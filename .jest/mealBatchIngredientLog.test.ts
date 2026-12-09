import type { LogEntry, MetadataField } from '../src/types/behavior';
import { applyIngredientAmountToLog } from '../src/utils/meal-batch-utils';

const weight: MetadataField = { key: 'w', label: 'Weight', calculation: 'amount', formula: '{b} - {a}' };

const log = (metadata: Record<string, number>): LogEntry => ({ id: 'l', timestamp: 1, metadata });

describe('applyIngredientAmountToLog', () => {
  it('turns the old amount into Before and the new amount into the result', () => {
    const next = applyIngredientAmountToLog(log({ w: 500 }), weight, 200);
    expect(next.metadata).toEqual({ w: 200, b: 500, a: 300 });
  });

  it('keeps Before when the log is already a formula', () => {
    const next = applyIngredientAmountToLog(log({ w: 200, b: 500, a: 300 }), weight, 150);
    expect(next.metadata).toEqual({ w: 150, b: 500, a: 350 });
  });

  it('leaves the log alone when the amount is unchanged', () => {
    const original = log({ w: 500 });
    expect(applyIngredientAmountToLog(original, weight, 500)).toBe(original);
  });

  it('only sets the amount when there is no Before - After formula', () => {
    const next = applyIngredientAmountToLog(log({ w: 500 }), { ...weight, formula: undefined }, 200);
    expect(next.metadata).toEqual({ w: 200 });
  });
});
