import type {
  BehaviorEntry,
  Category,
  LogEntry,
  MealRecipe,
  MealRecipeIngredient,
  MetadataField,
} from '../types/behavior';
import { getLogEndTimestamp } from './log-utils';
import { getIngredientTotals } from './meal-batch-utils';
import {
  buildLogMetadata,
  getBehaviorAmountField,
  getBehaviorMetadataFields,
  getCalculatedMetadataFields,
  getInitialLogMetadataValues,
} from './metadata-calculation-utils';
import { roundTo2 } from './number-utils';

/** Totals by field key (kcal, protein...) of a list of foods, each with its own rates and rate basis. */
export function sumFoodTotals(
  foods: { behavior: BehaviorEntry; amount: number }[],
  categories: Category[],
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const food of foods) {
    const own = getIngredientTotals(getBehaviorMetadataFields(food.behavior, categories), food);
    for (const [key, value] of Object.entries(own)) totals[key] = (totals[key] ?? 0) + value;
  }
  return totals;
}

/** A meal's ingredients with their behaviours; ones that were deleted are left out. */
export function resolveIngredients(
  ingredients: MealRecipeIngredient[],
  behaviors: BehaviorEntry[],
): { behavior: BehaviorEntry; amount: number }[] {
  return ingredients.flatMap(({ behaviorId, amount }) => {
    const behavior = behaviors.find(candidate => candidate.id === behaviorId);
    return behavior ? [{ behavior, amount }] : [];
  });
}

/** What a log of `amount` of a food saves, the same as typing the amount in its log form. */
export function buildFoodLogMetadata(
  behavior: BehaviorEntry,
  categories: Category[],
  amount: number,
): Record<string, string | number> {
  const fields = getBehaviorMetadataFields(behavior, categories);
  const amountField = getBehaviorAmountField(behavior, fields);
  if (!amountField) return {};
  return (
    buildLogMetadata({
      fields,
      amountField,
      values: {
        ...getInitialLogMetadataValues(fields, amountField, behavior.defaultMetadata),
        [amountField.key]: String(amount),
      },
      defaultMetadata: behavior.defaultMetadata,
      rateBasis: behavior.metadataRateBasis,
    }) ?? {}
  );
}

interface AddMealLogParams {
  mealId: string;
  log: LogEntry;
  /** Undefined = the meal's own. */
  ingredients?: MealRecipeIngredient[];
  makeId: () => string;
}

/** Adds a log to a quick meal, carrying the macros of its ingredients, and a linked log to every ingredient. The
 *  linked logs hold only the amount, so nothing counts twice. Values already in the log's metadata win. */
export function addMealLog(
  behaviors: BehaviorEntry[],
  categories: Category[],
  { mealId, log, ingredients, makeId }: AddMealLogParams,
): BehaviorEntry[] {
  const meal = behaviors.find(behavior => behavior.id === mealId);
  if (!meal) return behaviors;
  const used = ingredients ?? meal.meal?.ingredients ?? [];
  const totals = sumFoodTotals(resolveIngredients(used, behaviors), categories);
  const macros = Object.fromEntries(Object.entries(totals).map(([key, value]) => [key, roundTo2(value)]));
  const amounts = new Map<string, number>();
  for (const { behaviorId, amount } of used) {
    if (amount > 0) amounts.set(behaviorId, (amounts.get(behaviorId) ?? 0) + amount);
  }
  return behaviors.map(behavior => {
    if (behavior.id === mealId) {
      return {
        ...behavior,
        lastTimestamp: Math.max(behavior.lastTimestamp ?? 0, getLogEndTimestamp(log)),
        logs: [...behavior.logs, { ...log, metadata: { ...macros, ...log.metadata } }],
      };
    }
    const amount = amounts.get(behavior.id);
    const amountField = getBehaviorAmountField(behavior, getBehaviorMetadataFields(behavior, categories));
    if (amount == null || !amountField) return behavior;
    return {
      ...behavior,
      lastTimestamp: Math.max(behavior.lastTimestamp ?? 0, log.timestamp),
      logs: [
        ...behavior.logs,
        {
          id: makeId(),
          timestamp: log.timestamp,
          metadata: { [amountField.key]: amount },
          batchBehaviorId: mealId,
          mealLogId: log.id,
        },
      ],
    };
  });
}

function withLogs(behavior: BehaviorEntry, logs: LogEntry[]): BehaviorEntry {
  return { ...behavior, logs, lastTimestamp: logs.length > 0 ? Math.max(...logs.map(getLogEndTimestamp)) : null };
}

/** Drops the ingredient logs of a meal's log that is being deleted, which puts the food back in the fridge. */
export function removeMealIngredientLogs(behaviors: BehaviorEntry[], mealLogId: string): BehaviorEntry[] {
  return behaviors.map(behavior =>
    behavior.logs.some(log => log.mealLogId === mealLogId)
      ? withLogs(
          behavior,
          behavior.logs.filter(log => log.mealLogId !== mealLogId),
        )
      : behavior,
  );
}

/** Keeps the ingredient logs of a meal's log at its time when that is edited. */
export function moveMealIngredientLogs(
  behaviors: BehaviorEntry[],
  mealLogId: string,
  timestamp: number,
): BehaviorEntry[] {
  return behaviors.map(behavior =>
    behavior.logs.some(log => log.mealLogId === mealLogId && log.timestamp !== timestamp)
      ? withLogs(
          behavior,
          behavior.logs.map(log => (log.mealLogId === mealLogId ? { ...log, timestamp } : log)),
        )
      : behavior,
  );
}

/** How many times a meal can be made from what is left at home. */
export function getMealTimes(meal: MealRecipe, leftById: ReadonlyMap<string, number>): number {
  const needed = new Map<string, number>();
  for (const { behaviorId, amount } of meal.ingredients) {
    if (amount > 0) needed.set(behaviorId, (needed.get(behaviorId) ?? 0) + amount);
  }
  if (needed.size === 0) return 0;
  return Math.min(...[...needed].map(([id, amount]) => Math.floor((leftById.get(id) ?? 0) / amount + 1e-9)));
}

/** Ingredients there is not enough of at home for one go. */
export function getMissingIngredients(meal: MealRecipe, leftById: ReadonlyMap<string, number>): MealRecipeIngredient[] {
  return meal.ingredients.filter(({ behaviorId, amount }) => (leftById.get(behaviorId) ?? 0) < amount - 1e-9);
}

/** The calculated fields (kcal, protein...) the foods have, first category first, without repeats. */
export function getMacroFields(behaviors: BehaviorEntry[], categories: Category[]): MetadataField[] {
  const byKey = new Map<string, MetadataField>();
  for (const behavior of behaviors) {
    for (const field of getCalculatedMetadataFields(getBehaviorMetadataFields(behavior, categories))) {
      if (!byKey.has(field.key)) byKey.set(field.key, field);
    }
  }
  return [...byKey.values()];
}
