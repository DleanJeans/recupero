import { getCookRaceStats, getCookSessionTotals, getRaceProgress } from '../src/utils/cook-race-utils';

const log = (timestamp: number, minutes?: number) => ({
  id: String(timestamp),
  timestamp,
  endTimestamp: minutes == null ? undefined : timestamp + minutes * 60000,
  metadata: {},
});

const DAY = 86400000;

describe('cook race utils', () => {
  it('takes the last and best timed session before now', () => {
    const stats = getCookRaceStats([log(DAY, 50), log(2 * DAY, 40), log(3 * DAY), log(9 * DAY, 10)], 5 * DAY);
    expect(stats.lastMs).toBe(40 * 60000);
    expect(stats.bestMs).toBe(40 * 60000);
  });

  it('ignores earlier sessions on the same day', () => {
    const stats = getCookRaceStats([log(DAY, 50), log(2 * DAY + 3600000, 5)], 2 * DAY + 7200000);
    expect(stats.lastMs).toBe(50 * 60000);
  });

  it('is empty without timed sessions', () => {
    expect(getCookRaceStats([log(DAY)], 5 * DAY)).toEqual({});
  });

  it('computes progress', () => {
    expect(getRaceProgress(30, 60)).toBe(0.5);
    expect(getRaceProgress(30, 0)).toBe(0);
  });

  it('totals this cook (same day) and all timed logs', () => {
    const totals = getCookSessionTotals([log(DAY, 50), log(2 * DAY, 10), log(2 * DAY + 3600000, 5)], {
      cookTimestamp: 2 * DAY + 7200000,
      liveMs: 60000,
    });
    expect(totals.thisCookMs).toBe(16 * 60000);
    expect(totals.allMs).toBe(66 * 60000);
  });
});
