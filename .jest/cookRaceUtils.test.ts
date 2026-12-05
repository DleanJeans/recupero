import { getCookRaceStats, getRaceProgress } from '../src/utils/cook-race-utils';

const log = (timestamp: number, minutes?: number) => ({
  id: String(timestamp),
  timestamp,
  endTimestamp: minutes == null ? undefined : timestamp + minutes * 60000,
  metadata: {},
});

describe('cook race utils', () => {
  it('takes the last and best timed session before now', () => {
    const stats = getCookRaceStats([log(1000, 50), log(2000, 40), log(3000), log(9000, 10)], 5000);
    expect(stats.lastMs).toBe(40 * 60000);
    expect(stats.bestMs).toBe(40 * 60000);
  });

  it('is empty without timed sessions', () => {
    expect(getCookRaceStats([log(1000)], 5000)).toEqual({});
  });

  it('computes progress', () => {
    expect(getRaceProgress(30, 60)).toBe(0.5);
    expect(getRaceProgress(30, 0)).toBe(0);
  });
});
