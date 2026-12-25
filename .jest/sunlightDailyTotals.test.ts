import { mergeSunlightTotals } from '../src/utils/sunlight-daily-totals-utils';

const day = (date: number, minutes: number, located = true) => ({
  dayStart: new Date(2026, 11, date).getTime(),
  located,
  minutes,
});
const since = new Date(2026, 11, 20, 9).getTime();

describe('mergeSunlightTotals', () => {
  it('saves finished days only, without today or days not fully tracked', () => {
    const days = [day(25, 12), day(24, 40.4), day(23, 0), day(22, 5, false), day(20, 9)];
    expect(mergeSunlightTotals({ '2026-12-01': 30 }, days, since)).toEqual({
      '2026-12-01': 30,
      '2026-12-24': 40,
      '2026-12-23': 0,
    });
  });

  it('returns the same object when nothing changed', () => {
    const saved = { '2026-12-24': 40 };
    expect(mergeSunlightTotals(saved, [day(25, 1), day(24, 40)], since)).toBe(saved);
  });

  it('drops days older than about 13 months', () => {
    expect(mergeSunlightTotals({ '2025-10-01': 3 }, [day(25, 1)], since)).toEqual({});
  });
});
