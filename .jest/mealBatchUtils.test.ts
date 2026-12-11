import type { BehaviorEntry, Category } from '../src/types/behavior';
import {
  buildBatchName,
  formatMacroLine,
  getBatchRates,
  getBatchStatus,
  getLeftoverAdjustment,
  getPortionRunEnds,
  getPortionValues,
  getSuggestedPortionAmount,
  getWaterChangeText,
  nestMealBatches,
  stripBatchNameDate,
  sumBatchTotals,
  syncBatchIngredientLogs,
} from '../src/utils/meal-batch-utils';

const fields = [
  { key: 'amt', label: 'Amount', unit: 'g', calculation: 'amount' as const },
  { key: 'kcal', label: 'Calorie', unit: 'kcal', calculation: 'per100' as const },
  { key: 'p', label: 'Protein', unit: 'g', calculation: 'per100' as const },
];
const categories: Category[] = [{ id: 'food', name: 'Food', emoji: '🍽️', metadataFields: fields }];
const food = (
  id: string,
  kcal: number,
  p: number,
  basis?: number,
  extra: Partial<BehaviorEntry> = {},
): BehaviorEntry => ({
  id,
  name: id,
  type: 'neutral',
  categoryId: 'food',
  lastTimestamp: null,
  metadata: {},
  defaultMetadata: { kcal, p },
  metadataRateBasis: basis,
  logs: [],
  cooldownMinutes: 0,
  ...extra,
});

describe('meal batch maths', () => {
  const chicken = food('chicken', 120, 22.5);
  const rice = food('rice', 108, 2.1, 30); // per 30 g: 360 kcal / 100 g

  it('scales each ingredient by its own rate basis', () => {
    const totals = sumBatchTotals(fields, [
      { behavior: chicken, amount: 500 },
      { behavior: rice, amount: 200 },
    ]);
    expect(totals.kcal).toBeCloseTo(600 + 720);
    expect(totals.p).toBeCloseTo(112.5 + 14);
  });

  it('turns totals into rates per 100 and per portion', () => {
    const totals = { kcal: 1555, p: 134.4 };
    expect(getBatchRates(totals, 1650).kcal).toBeCloseTo(94.2424, 3);
    expect(getBatchRates(totals, 1650, 30).kcal).toBeCloseTo(28.2727, 3);
    expect(getPortionValues(totals, 1650, 380).kcal).toBe(358.12);
  });

  it('ignores bad amounts', () => {
    expect(sumBatchTotals(fields, [{ behavior: chicken, amount: 0 }])).toEqual({});
    expect(getBatchRates({ kcal: 10 }, 0)).toEqual({});
  });

  it('reports leftovers from logged amounts', () => {
    const batch = food('b', 1, 1, undefined, {
      metadataAmountFieldKey: 'amt',
      batch: { ingredients: [], cookedAmount: 1650, cookedAt: 0 },
      logs: [
        { id: '1', timestamp: 1, metadata: { amt: 380 } },
        { id: '2', timestamp: 2, metadata: { amt: 400 } },
      ],
    });
    expect(getBatchStatus(batch, categories)).toMatchObject({ eaten: 780, left: 870, portions: 2, unit: 'g' });
    expect(getBatchStatus(food('x', 1, 1), categories)).toBeNull();
  });

  it('suggests a portion size and names batches', () => {
    expect(getSuggestedPortionAmount(1650, 4)).toBe(415);
    expect(getSuggestedPortionAmount(1650, undefined)).toBeUndefined();
    const name = buildBatchName('Chicken rice', new Date(2026, 10, 16).getTime());
    expect(name).toBe('Chicken rice · Nov 16');
    expect(stripBatchNameDate(name)).toBe('Chicken rice');
  });

  it('rescales rates when the leftover shows water evaporated', () => {
    const batch = food('b', 100, 10, undefined, {
      metadataAmountFieldKey: 'amt',
      defaultMetadata: { kcal: 100, p: 10, amt: 400 },
      batch: { ingredients: [], cookedAmount: 1000, cookedAt: 0 },
      logs: [{ id: '1', timestamp: 1, metadata: { amt: 400 } }],
    });
    // 400 eaten + 500 left = 900 g really cooked
    const adjusted = getLeftoverAdjustment(batch, categories, 500);
    expect(adjusted?.cookedAmount).toBe(900);
    expect(adjusted?.defaultMetadata.kcal).toBeCloseTo(111.1111, 3);
    expect(adjusted?.defaultMetadata.amt).toBe(400);
    expect(getLeftoverAdjustment(batch, categories, -1)).toBeNull();
  });
});

describe('syncBatchIngredientLogs', () => {
  const batch = food('pot', 100, 10, undefined, {
    batch: { ingredients: [{ behaviorId: 'rice', name: 'rice', amount: 200 }], cookedAmount: 500, cookedAt: 1000 },
  });
  let n = 0;
  const makeId = () => `id${n++}`;

  it('gives each ingredient one amount-only log, and is idempotent', () => {
    const once = syncBatchIngredientLogs(
      [food('rice', 130, 3, undefined, { metadataAmountFieldKey: 'amt' }), batch],
      categories,
      'pot',
      makeId,
    );
    const twice = syncBatchIngredientLogs(once, categories, 'pot', makeId);
    const rice = twice.find(b => b.id === 'rice');
    expect(rice?.logs).toHaveLength(1);
    expect(rice?.logs[0]).toMatchObject({ batchBehaviorId: 'pot', timestamp: 1000, metadata: { amt: 200 } });
    expect(twice.find(b => b.id === 'pot')?.logs).toHaveLength(0);
  });
});

describe('getWaterChangeText', () => {
  it('describes water lost and soaked up', () => {
    expect(getWaterChangeText(2600, 2294, 'g')).toBe('2600 g raw → 2294 g cooked (12% water lost)');
    expect(getWaterChangeText(100, 250, 'g')).toBe('100 g raw → 250 g cooked (150% water soaked up)');
  });
});

describe('portion macro helpers', () => {
  it('marks the end of each run of equal portions', () => {
    expect(getPortionRunEnds([600, 600, 600, 494])).toEqual([false, false, true, true]);
    expect(getPortionRunEnds([600, undefined])).toEqual([true, false]);
  });

  it('formats a short macro line', () => {
    const fields = [
      { key: 'k', label: 'Calorie', unit: 'kcal' },
      { key: 'p', label: 'Protein', unit: 'g' },
    ];
    expect(formatMacroLine(fields, { k: 404.6, p: 35.64 })).toBe('405 kcal · 35.6 P');
  });
});

describe('nestMealBatches', () => {
  const soup = food('soup', 50, 3);
  const batch = (
    id: string,
    cookedAt: number,
    extra: Partial<BehaviorEntry['batch']> = {},
    more: Partial<BehaviorEntry> = {},
  ) =>
    food(id, 50, 3, undefined, {
      batch: { ingredients: [], cookedAmount: 1000, cookedAt, baseBehaviorId: 'soup', ...extra },
      ...more,
    });

  it('moves open batches into their dish, newest first', () => {
    const older = batch('pot1', 1);
    const newer = batch('pot2', 2);
    const { behaviors, batchesByBaseId } = nestMealBatches([older, soup, newer, chicken()]);
    expect(behaviors.map(b => b.id)).toEqual(['soup', 'chicken']);
    expect(batchesByBaseId.get('soup')?.map(b => b.id)).toEqual(['pot2', 'pot1']);
  });

  it('keeps a batch as its own card when its dish is not listed', () => {
    const pot = batch('pot1', 1);
    const { behaviors, batchesByBaseId } = nestMealBatches([pot, chicken()]);
    expect(behaviors).toEqual([pot, expect.objectContaining({ id: 'chicken' })]);
    expect(batchesByBaseId.size).toBe(0);
  });

  it('leaves finished, archived and dish-less batches alone', () => {
    const finished = batch('pot1', 1, { finishedAt: 5 });
    const archived = batch('pot2', 1, {}, { archivedAt: 5 });
    const loose = batch('pot3', 1, { baseBehaviorId: undefined });
    const { behaviors, batchesByBaseId } = nestMealBatches([soup, finished, archived, loose]);
    expect(behaviors.map(b => b.id)).toEqual(['soup', 'pot1', 'pot2', 'pot3']);
    expect(batchesByBaseId.size).toBe(0);
  });

  function chicken() {
    return food('chicken', 120, 22.5);
  }
});
