import type { BehaviorEntry, Category, FoodPlace, FoodStock, MetadataField } from '../types/behavior';
import type { TaskEntry } from '../types/task';
import { isArchived } from './archive-utils';
import { getLogEndTimestamp } from './log-utils';
import { getBatchStatus } from './meal-batch-utils';
import { getMealTimes, sumFoodTotals } from './meal-utils';
import {
  getBehaviorAmountField,
  getBehaviorMetadataFields,
  getCalculatedMetadataFields,
} from './metadata-calculation-utils';
import { roundTo2 } from './number-utils';
import { getTaskList } from './task-utils';

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;
/** Days a cooked pot keeps in the fridge until another day is set. */
const POT_DAYS = 4;
/** Bought items are offered for this long. */
const BOUGHT_DAYS = 7;

export const FOOD_PLACES: { id: FoodPlace; label: string; days: number }[] = [
  { id: 'fridge', label: 'Fridge', days: 7 },
  { id: 'freezer', label: 'Freezer', days: 90 },
  { id: 'pantry', label: 'Pantry', days: 180 },
];

export function getPlaceDays(place: FoodPlace): number {
  return FOOD_PLACES.find(item => item.id === place)?.days ?? 7;
}

/** A behaviour that can be kept at home: it is weighed or counted, and its category works out rates (kcal...). */
export function isStockableFood(behavior: BehaviorEntry, categories: Category[]): boolean {
  if (behavior.batch || behavior.meal || isArchived(behavior)) return false;
  const fields = getBehaviorMetadataFields(behavior, categories);
  return getCalculatedMetadataFields(fields).length > 0 && getBehaviorAmountField(behavior, fields) != null;
}

/** When each cooked batch was cooked, by its id. A purchase used in a batch leaves the fridge then. */
function getCookTimes(behaviors: BehaviorEntry[]): Map<string, number> {
  return new Map(behaviors.flatMap(({ id, batch }) => (batch ? [[id, batch.cookedAt] as const] : [])));
}

/** What is left of a stocked food: the amount last set, minus everything logged since. Never below 0. */
export function getStockLeft(
  behavior: BehaviorEntry,
  categories: Category[],
  cookTimes: ReadonlyMap<string, number> = new Map(),
): number {
  const { stock } = behavior;
  if (!stock) return 0;
  const amountField = getBehaviorAmountField(behavior, getBehaviorMetadataFields(behavior, categories));
  if (!amountField) return stock.amount;
  const seen = new Set(stock.seenLogIds);
  let used = 0;
  for (const log of behavior.logs) {
    const at = (log.usedInBatchId && cookTimes.get(log.usedInBatchId)) || getLogEndTimestamp(log);
    if (at < stock.asOf || seen.has(log.id)) continue;
    const value = log.metadata?.[amountField.key];
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) used += value;
  }
  return Math.max(0, roundTo2(stock.amount - used));
}

/** The stock after setting what is left right now. Logs count from the start of this minute, since the log form
 *  works in minutes; the ones already there are remembered so they are not taken off again. */
export function setStockAmount(
  behavior: BehaviorEntry,
  amount: number,
  changes: Partial<Omit<FoodStock, 'amount' | 'asOf' | 'seenLogIds'>>,
  now: number,
  behaviors: BehaviorEntry[] = [],
): FoodStock {
  const asOf = Math.floor(now / MINUTE_MS) * MINUTE_MS;
  const cookTimes = getCookTimes(behaviors);
  const seenLogIds = behavior.logs
    .filter(log => ((log.usedInBatchId && cookTimes.get(log.usedInBatchId)) || getLogEndTimestamp(log)) >= asOf)
    .map(log => log.id);
  const { seenLogIds: _old, ...previous } = behavior.stock ?? { place: 'fridge' as const, full: amount };
  return {
    ...previous,
    ...changes,
    amount: roundTo2(amount),
    full: Math.max(amount, changes.full ?? previous.full),
    asOf,
    ...(seenLogIds.length > 0 ? { seenLogIds } : {}),
  };
}

export interface FridgeItem {
  behavior: BehaviorEntry;
  left: number;
  full: number;
  unit: string;
  place: FoodPlace;
  useBy?: number;
  counted: boolean;
  /** A cooked batch; `portions` is empty when it was not weighed out. */
  pot?: { cookedAt: number; portions: { id: string; amount: number; eaten: boolean }[] };
}

/** One food or cooked batch as it stands at home, even when none is left. Null when it was never put there. */
export function getFridgeItem(
  behavior: BehaviorEntry,
  categories: Category[],
  cookTimes?: ReadonlyMap<string, number>,
): FridgeItem | null {
  if (isArchived(behavior)) return null;
  const { batch, stock } = behavior;
  if (batch) {
    const status = getBatchStatus(behavior, categories);
    if (!status || status.finished) return null;
    const place = stock?.place ?? 'fridge';
    return {
      behavior,
      left: status.left,
      full: status.cooked,
      unit: status.unit,
      place,
      useBy: stock?.useBy ?? batch.cookedAt + (place === 'fridge' ? POT_DAYS : getPlaceDays(place)) * DAY_MS,
      counted: !stock?.uncounted,
      pot: {
        cookedAt: batch.cookedAt,
        portions: (batch.portions ?? []).map(({ id, amount, done }) => ({
          id,
          amount,
          eaten: done === true || behavior.logs.some(log => log.batchPortionId === id),
        })),
      },
    };
  }
  if (!stock) return null;
  return {
    behavior,
    left: getStockLeft(behavior, categories, cookTimes),
    full: stock.full,
    unit: getBehaviorAmountField(behavior, getBehaviorMetadataFields(behavior, categories))?.unit ?? '',
    place: stock.place,
    useBy: stock.useBy,
    counted: !stock.uncounted,
  };
}

/** Everything at home, cooked pots first, then what to use soonest. */
export function getFridgeItems(behaviors: BehaviorEntry[], categories: Category[]): FridgeItem[] {
  const cookTimes = getCookTimes(behaviors);
  return behaviors
    .flatMap(behavior => getFridgeItem(behavior, categories, cookTimes) ?? [])
    .filter(item => item.left > 0)
    .sort((a, b) => Number(b.pot != null) - Number(a.pot != null) || (a.useBy ?? Infinity) - (b.useBy ?? Infinity));
}

export function getLeftById(items: FridgeItem[]): Map<string, number> {
  return new Map(items.map(item => [item.behavior.id, item.left]));
}

/** Calendar days until the use-by day: 0 = today, negative = past. */
export function getDaysLeft(useBy: number, now: number): number {
  const startOfDay = (time: number) => new Date(time).setHours(0, 0, 0, 0);
  return Math.round((startOfDay(useBy) - startOfDay(now)) / DAY_MS);
}

/** Noon of the day `days` from now, so clock changes never move it to another day. */
export function getUseBy(days: number, now: number): number {
  const date = new Date(now);
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return date.getTime();
}

export function isUseSoon(item: Pick<FridgeItem, 'useBy'>, now: number): boolean {
  return item.useBy != null && getDaysLeft(item.useBy, now) <= 1;
}

/** "use by tomorrow", "5 days left", "3 weeks left". */
export function formatUseBy(useBy: number, now: number): string {
  const days = getDaysLeft(useBy, now);
  if (days < 0) return 'past its date';
  if (days === 0) return 'use today';
  if (days === 1) return 'use by tomorrow';
  if (days < 14) return `${days} days left`;
  if (days < 60) return `${Math.round(days / 7)} weeks left`;
  return `${Math.round(days / 30)} months left`;
}

export function formatFoodAmount(amount: number, unit: string): string {
  const value = String(Math.round(amount * 10) / 10);
  return unit ? `${value} ${unit}` : value;
}

export function isCalorieField(field: Pick<MetadataField, 'unit' | 'label'>): boolean {
  return /kcal|cal/i.test(field.unit ?? '') || /calor|kcal/i.test(field.label);
}

export interface FoodCoverage {
  field: MetadataField;
  stored: number;
  /** Daily goal; undefined when the field has none. */
  goal?: number;
  /** Days the stored food lasts at that goal. */
  days?: number;
}

/** Counted food at home against each field's daily goal. Calories fall back to the energy burned in a day. */
export function getFoodCoverage(
  items: FridgeItem[],
  fields: MetadataField[],
  categories: Category[],
  dailyBurn?: number,
): FoodCoverage[] {
  const totals = sumFoodTotals(
    items.filter(item => item.counted).map(item => ({ behavior: item.behavior, amount: item.left })),
    categories,
  );
  return fields.slice(0, 4).map(field => {
    const own = field.dailyGoal != null && field.dailyGoal > 0 ? field.dailyGoal : undefined;
    const goal = own ?? (isCalorieField(field) && dailyBurn ? Math.round(dailyBurn) : undefined);
    const stored = totals[field.key] ?? 0;
    return { field, stored, ...(goal ? { goal, days: stored / goal } : {}) };
  });
}

/** Days of food at home: by calories, or by whichever goal runs out first when calories have none. */
export function getFoodDays(coverage: FoodCoverage[]): number | undefined {
  const calories = coverage.find(entry => isCalorieField(entry.field) && entry.days != null);
  if (calories) return calories.days;
  const days = coverage.flatMap(entry => (entry.days != null ? [entry.days] : []));
  return days.length > 0 ? Math.min(...days) : undefined;
}

/** "2,070 kcal, 261 g protein and 102 g fat": what is missing for `days` days. Empty when there is enough. */
export function formatShortage(coverage: FoodCoverage[], days: number): string {
  const parts = coverage.flatMap(({ field, stored, goal }) => {
    const missing = goal != null ? Math.round(goal * days - stored) : 0;
    if (missing < 1) return [];
    const amount = `${missing.toLocaleString('en-US')}${field.unit ? ` ${field.unit}` : ''}`;
    return [isCalorieField(field) ? amount : `${amount} ${field.label.toLowerCase()}`];
  });
  if (parts.length < 2) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

/** Splits items into shelves of `columns` slots; a cooked pot takes two. */
export function packShelves(items: FridgeItem[], columns: number): FridgeItem[][] {
  const shelves: FridgeItem[][] = [];
  let used = columns;
  for (const item of items) {
    const width = item.pot ? 2 : 1;
    if (used + width > columns) {
      shelves.push([]);
      used = 0;
    }
    shelves[shelves.length - 1].push(item);
    used += width;
  }
  return shelves;
}

/** The meal that can be made now and uses the most of the foods to finish soon. */
export function pickMealForSoon(
  meals: BehaviorEntry[],
  soon: FridgeItem[],
  leftById: ReadonlyMap<string, number>,
): { meal: BehaviorEntry; uses: number } | undefined {
  const ids = new Set(soon.map(item => item.behavior.id));
  let best: { meal: BehaviorEntry; uses: number } | undefined;
  for (const behavior of meals) {
    if (!behavior.meal || getMealTimes(behavior.meal, leftById) < 1) continue;
    const uses = new Set(behavior.meal.ingredients.map(item => item.behaviorId).filter(id => ids.has(id))).size;
    if (uses > (best?.uses ?? 0)) best = { meal: behavior, uses };
  }
  return best;
}

const cleanName = (name: string) => name.trim().toLowerCase();

/** Foods ticked off the shopping list lately and not put away since, matched by name. */
export function getBoughtFoods(
  tasks: TaskEntry[],
  behaviors: BehaviorEntry[],
  categories: Category[],
  now: number,
): BehaviorEntry[] {
  const foods = behaviors.filter(behavior => isStockableFood(behavior, categories));
  const found = new Set<BehaviorEntry>();
  for (const task of tasks) {
    if (task.archived || task.completedDates.length === 0) continue;
    const linked = task.behaviorId ? behaviors.find(behavior => behavior.id === task.behaviorId) : undefined;
    if (getTaskList(task, linked) !== 'shopping') continue;
    const boughtAt = Math.max(
      ...task.completedDates.map(date => task.completedAtByDate?.[date] ?? new Date(`${date}T12:00:00`).getTime()),
    );
    if (now - boughtAt > BOUGHT_DAYS * DAY_MS) continue;
    const food = foods.find(({ name }) => cleanName(name) === cleanName(task.title));
    if (food && (food.stock?.asOf ?? 0) < boughtAt) found.add(food);
  }
  return [...found];
}

/** Which of these foods are not on the open shopping list yet. */
export function getNotOnShoppingList(names: string[], tasks: TaskEntry[]): string[] {
  const open = new Set(
    tasks
      .filter(task => !task.archived && task.list === 'shopping' && task.completedDates.length === 0)
      .map(task => cleanName(task.title)),
  );
  return [...new Set(names)].filter(name => !open.has(cleanName(name)));
}
