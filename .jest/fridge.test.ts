vi.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: vi.fn(async () => null), setItem: vi.fn(async () => undefined), removeItem: vi.fn() },
}));

import { useBehaviorStore } from '../src/store/behavior-store';
import type { BehaviorEntry, Category, LogEntry } from '../src/types/behavior';
import type { TaskEntry } from '../src/types/task';
import {
  formatShortage,
  formatUseBy,
  getBoughtFoods,
  getFoodCoverage,
  getFoodDays,
  getFridgeItems,
  getLeftById,
  getNotOnShoppingList,
  getStockLeft,
  getUseBy,
  isStockableFood,
  packShelves,
  pickMealForSoon,
  setStockAmount,
} from '../src/utils/fridge-utils';
import { buildFoodLogMetadata, getMealTimes, getMissingIngredients } from '../src/utils/meal-utils';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2026, 11, 25, 14, 50, 30).getTime();
const fields = [
  { key: 'amt', label: 'Weight', unit: 'g', calculation: 'amount' as const },
  { key: 'kcal', label: 'Calorie', unit: 'kcal', calculation: 'per100' as const },
  { key: 'p', label: 'Protein', unit: 'g', calculation: 'per100' as const, dailyGoal: 100 },
];
const categories: Category[] = [{ id: 'food', name: 'Food', emoji: '🍽️', metadataFields: fields }];
const food = (id: string, kcal: number, p: number, extra: Partial<BehaviorEntry> = {}): BehaviorEntry => ({
  id,
  name: id,
  type: 'neutral',
  categoryId: 'food',
  lastTimestamp: null,
  metadata: {},
  defaultMetadata: { kcal, p },
  logs: [],
  cooldownMinutes: 0,
  ...extra,
});
const eat = (id: string, timestamp: number, amt: number, extra: Partial<LogEntry> = {}): LogEntry => ({
  id,
  timestamp,
  metadata: { amt },
  ...extra,
});
const stocked = (behavior: BehaviorEntry, amount: number, at = NOW - DAY, days = 5): BehaviorEntry => ({
  ...behavior,
  stock: setStockAmount(behavior, amount, { place: 'fridge', useBy: getUseBy(days, NOW) }, at),
});

describe('what is left of a food', () => {
  it('takes off what was logged since, and nothing older', () => {
    const rice = stocked(food('rice', 360, 7, { logs: [eat('old', NOW - 2 * DAY, 100)] }), 500);
    const eaten = { ...rice, logs: [...rice.logs, eat('new', NOW, 120)] };
    expect(getStockLeft(eaten, categories)).toBe(380);
    expect(getStockLeft({ ...rice, logs: [...rice.logs, eat('all', NOW, 900)] }, categories)).toBe(0);
  });

  it('does not take off logs from the same minute that the new amount already counts', () => {
    const rice = food('rice', 360, 7, { logs: [eat('before', NOW - 5000, 100)] });
    const fixed = stocked(rice, 400, NOW);
    expect(getStockLeft(fixed, categories)).toBe(400);
    // The log form rounds to the minute, so a log made just after can be dated a few seconds before.
    expect(getStockLeft({ ...fixed, logs: [...fixed.logs, eat('after', NOW - 20000, 50)] }, categories)).toBe(350);
  });

  it('takes a purchase used in a batch off when the batch was cooked', () => {
    const rice = stocked(food('rice', 360, 7), 500);
    const used = { ...rice, logs: [eat('bought', NOW - 5 * DAY, 200, { usedInBatchId: 'pot' })] };
    expect(getStockLeft(used, categories, new Map([['pot', NOW]]))).toBe(300);
  });

  it('keeps the place and date when only the amount is corrected', () => {
    const rice = stocked(food('rice', 360, 7), 500);
    const next = setStockAmount(rice, 200, {}, NOW);
    expect(next).toMatchObject({ amount: 200, full: 500, place: 'fridge', useBy: rice.stock?.useBy });
  });
});

describe('the fridge', () => {
  const pot = food('pot', 150, 10, {
    batch: {
      ingredients: [],
      cookedAmount: 900,
      cookedAt: NOW - DAY,
      portions: [
        { id: 'a', amount: 300 },
        { id: 'b', amount: 600 },
      ],
    },
    logs: [eat('p', NOW, 300, { batchPortionId: 'a' })],
  });
  const tofu = stocked(food('tofu', 120, 12), 300, NOW - DAY, 1);
  const rice = stocked(food('rice', 360, 7), 1000, NOW - DAY, 100);

  it('lists cooked pots by themselves, first, and hides what is used up', () => {
    const items = getFridgeItems([rice, tofu, pot, stocked(food('gone', 1, 1), 0)], categories);
    expect(items.map(item => item.behavior.id)).toEqual(['pot', 'tofu', 'rice']);
    expect(items[0]).toMatchObject({ left: 600, place: 'fridge' });
    expect(items[0].pot?.portions.map(portion => portion.eaten)).toEqual([true, false]);
  });

  it('leaves out finished pots, archived food, meals and food without rates', () => {
    const finished = { ...pot, batch: { ...pot.batch!, finishedAt: NOW } };
    expect(getFridgeItems([finished, { ...rice, archivedAt: NOW }], categories)).toEqual([]);
    expect(isStockableFood(food('walk', 0, 0, { categoryId: undefined }), categories)).toBe(false);
    expect(isStockableFood(pot, categories)).toBe(false);
    expect(isStockableFood(rice, categories)).toBe(true);
  });

  it('works out days of food from goals, with the energy burned standing in for calories', () => {
    const oil = { ...stocked(food('oil', 884, 0), 1000), stock: { ...rice.stock!, uncounted: true as const } };
    const items = getFridgeItems([rice, tofu, oil], categories);
    const coverage = getFoodCoverage(items, fields.slice(1), categories, 1980);
    expect(coverage.map(entry => Math.round(entry.stored))).toEqual([3960, 106]);
    expect(getFoodDays(coverage)).toBeCloseTo(2);
    expect(formatShortage(coverage, 3)).toBe('1,980 kcal and 194 g protein');
    expect(formatShortage(coverage, 1)).toBe('');
    expect(getFoodDays(getFoodCoverage(items, fields.slice(1), categories))).toBeCloseTo(1.06);
    expect(getFoodDays(getFoodCoverage(items, [fields[1]], categories))).toBeUndefined();
  });

  it('gives a pot two slots on a shelf', () => {
    const items = getFridgeItems([rice, tofu, pot], categories);
    expect(packShelves(items, 4).map(shelf => shelf.length)).toEqual([3]);
    expect(packShelves(items, 3).map(shelf => shelf.length)).toEqual([2, 1]);
    expect(packShelves([], 4)).toEqual([]);
  });

  it('words the use-by day by calendar days', () => {
    expect(formatUseBy(getUseBy(0, NOW), NOW)).toBe('use today');
    expect(formatUseBy(getUseBy(1, NOW), NOW)).toBe('use by tomorrow');
    expect(formatUseBy(getUseBy(5, NOW), NOW)).toBe('5 days left');
    expect(formatUseBy(getUseBy(-1, NOW), NOW)).toBe('past its date');
  });

  it('suggests the meal that uses the most of what must be finished', () => {
    const items = getFridgeItems([rice, tofu], categories);
    const meal = (id: string, ingredients: [string, number][]) =>
      food(id, 0, 0, {
        meal: { ingredients: ingredients.map(([behaviorId, amount]) => ({ behaviorId, name: behaviorId, amount })) },
      });
    const meals = [meal('plain', [['rice', 80]]), meal('bowl', [['tofu', 150]]), meal('big', [['tofu', 900]])];
    expect(pickMealForSoon(meals, [items[0]], getLeftById(items))?.meal.id).toBe('bowl');
  });
});

describe('meals', () => {
  const recipe = {
    ingredients: [
      { behaviorId: 'tofu', name: 'tofu', amount: 100 },
      { behaviorId: 'rice', name: 'rice', amount: 50 },
      { behaviorId: 'tofu', name: 'tofu', amount: 50 },
    ],
  };

  it('counts how many times it can be made, adding up a repeated ingredient', () => {
    expect(
      getMealTimes(
        recipe,
        new Map([
          ['tofu', 300],
          ['rice', 500],
        ]),
      ),
    ).toBe(2);
    expect(getMealTimes(recipe, new Map([['tofu', 300]]))).toBe(0);
    expect(getMealTimes({ ingredients: [] }, new Map())).toBe(0);
    expect(getMissingIngredients(recipe, new Map([['tofu', 300]])).map(item => item.name)).toEqual(['rice']);
  });

  const setup = () => {
    useBehaviorStore.setState({
      categories,
      behaviors: [stocked(food('tofu', 120, 12), 300), stocked(food('rice', 360, 7), 500)],
    });
    return useBehaviorStore
      .getState()
      .addMealBehavior({ name: 'Bowl', type: 'neutral', categoryId: 'food', meal: recipe });
  };
  const get = (id: string) => useBehaviorStore.getState().behaviors.find(behavior => behavior.id === id)!;

  it('saves its macros on the log and takes the food off the shelves', () => {
    const id = setup();
    const logId = useBehaviorStore.getState().logMeal(id);
    expect(get(id).logs[0].metadata).toEqual({ kcal: 360, p: 21.5 });
    expect(getStockLeft(get('tofu'), categories)).toBe(150);
    expect(getStockLeft(get('rice'), categories)).toBe(450);
    expect(get('tofu').logs[0]).toMatchObject({ batchBehaviorId: id, mealLogId: logId, metadata: { amt: 150 } });
  });

  it('puts the food back when the log is deleted and moves it along when edited', () => {
    const id = setup();
    const { logMeal, removeLog, updateLog } = useBehaviorStore.getState();
    const logId = logMeal(id);
    updateLog(id, logId, NOW - 3600_000, { kcal: 360 });
    expect(get('rice').logs[0].timestamp).toBe(NOW - 3600_000);
    removeLog(id, logId);
    expect(get('rice').logs).toEqual([]);
    expect(get('rice').lastTimestamp).toBeNull();
    expect(getStockLeft(get('tofu'), categories)).toBe(300);
  });

  it('does the same from the normal log form, keeping what was typed', () => {
    const id = setup();
    useBehaviorStore.getState().logBehavior(id, Date.now(), { notes: 'spicy', kcal: 500 });
    expect(get(id).logs[0].metadata).toEqual({ kcal: 500, p: 21.5, notes: 'spicy' });
    expect(getStockLeft(get('tofu'), categories)).toBe(150);
  });

  it('can be logged with other amounts, leaving the saved meal as it is', () => {
    const id = setup();
    useBehaviorStore.getState().logMeal(id, [{ behaviorId: 'rice', name: 'rice', amount: 200 }]);
    expect(get(id).logs[0].metadata).toEqual({ kcal: 720, p: 14 });
    expect(getStockLeft(get('rice'), categories)).toBe(300);
    expect(get(id).meal).toEqual(recipe);
  });

  it('logs a food amount like the log form does', () => {
    expect(buildFoodLogMetadata(food('egg', 70, 6, { metadataRateBasis: 1 }), categories, 2)).toEqual({
      amt: 2,
      kcal: 140,
      p: 12,
    });
  });
});

describe('shopping', () => {
  const task = (title: string, extra: Partial<TaskEntry> = {}): TaskEntry => ({
    id: title,
    title,
    scheduledDate: '2026-12-25',
    stars: 0,
    list: 'shopping',
    completedDates: ['2026-12-25'],
    completedAtByDate: { '2026-12-25': NOW - 60_000 },
    createdAt: 0,
    ...extra,
  });

  it('offers bought foods until they are put away', () => {
    const rice = food('Rice', 360, 7);
    const tasks = [task(' rice '), task('Soap'), task('Tofu', { list: 'next' })];
    expect(getBoughtFoods(tasks, [rice, food('Tofu', 1, 1)], categories, NOW)).toEqual([rice]);
    expect(getBoughtFoods(tasks, [stocked(rice, 100, NOW)], categories, NOW)).toEqual([]);
    expect(getBoughtFoods(tasks, [rice], categories, NOW + 10 * DAY)).toEqual([]);
  });

  it('does not list something to buy twice', () => {
    expect(getNotOnShoppingList(['Rice', 'Rice', 'Eggs'], [task('eggs', { completedDates: [] })])).toEqual(['Rice']);
  });
});
