import { getTodayBuildup } from '../src/utils/adenosine-today-utils';
import { type AdenosineSleep, DEFAULT_ADENOSINE_SETTINGS, getMissedBedtime } from '../src/utils/adenosine-utils';

const H = 3_600_000;
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
const linear = { ...DEFAULT_ADENOSINE_SETTINGS, model: 'linear' as const };
const curve = { ...DEFAULT_ADENOSINE_SETTINGS, model: 'curve' as const };
const sleep = (start: number, end: number): AdenosineSleep => ({
  start,
  end,
  asleepHours: (end - start) / H,
  behaviorId: 'sleep',
  logId: `${start}`,
});
const night = sleep(at(9, 23), at(10, 7));

describe('getTodayBuildup', () => {
  it('has nothing without sleep', () => {
    expect(getTodayBuildup([], linear, 0, at(10, 12))).toBeUndefined();
  });

  it('counts from 0 at waking up, whatever was left from before', () => {
    const earlier = sleep(at(9, 3), at(9, 7));
    expect(getTodayBuildup([night, earlier], linear, 0, at(10, 14))).toEqual({
      wokeAt: at(10, 7),
      hours: 7,
      sleeps: [],
    });
  });

  it('is lowered by a nap, never below 0, without starting over', () => {
    const nap = sleep(at(10, 13), at(10, 14));
    const today = getTodayBuildup([nap, night], linear, 0, at(10, 16));
    expect(today?.wokeAt).toBe(at(10, 7));
    expect(today?.hours).toBeCloseTo(6);
    expect(today?.sleeps).toEqual([{ from: nap.start, to: nap.end }]);
    const early = sleep(at(10, 7, 30), at(10, 8, 30));
    expect(getTodayBuildup([night, early], linear, 0, at(10, 9, 30))?.hours).toBeCloseTo(1);
    expect(getTodayBuildup([night, early], linear, 0, at(10, 8, 30))?.hours).toBe(0);
  });

  it('keeps the first waking up when you go back to sleep for long', () => {
    const first = sleep(at(10, 0), at(10, 5));
    const second = sleep(at(10, 9), at(10, 12, 30));
    const today = getTodayBuildup([second, first], linear, 0, at(10, 17));
    expect(today?.wokeAt).toBe(at(10, 5));
    expect(today?.hours).toBeCloseTo(4.5);
  });

  it('takes a night with a short time awake as one sleep', () => {
    const parts = [sleep(at(9, 23), at(10, 3)), sleep(at(10, 3, 30), at(10, 7))];
    expect(getTodayBuildup(parts, linear, 0, at(10, 8))?.wokeAt).toBe(at(10, 7));
  });

  it('goes on past midnight until the next long sleep', () => {
    expect(getTodayBuildup([night], linear, 0, at(11, 2))?.hours).toBeCloseTo(19);
    const next = sleep(at(11, 2), at(11, 9));
    expect(getTodayBuildup([next, night], linear, 0, at(11, 10))).toEqual({
      wokeAt: at(11, 9),
      hours: 1,
      sleeps: [],
    });
  });

  it('follows the day cut-off', () => {
    const evening = sleep(at(9, 21), at(10, 1));
    const morning = sleep(at(10, 5), at(10, 10));
    expect(getTodayBuildup([evening, morning], linear, 0, at(10, 12))?.wokeAt).toBe(at(10, 1));
    expect(getTodayBuildup([evening, morning], linear, 4, at(10, 12))?.wokeAt).toBe(at(10, 10));
  });

  it('uses naps when that is all there is', () => {
    expect(getTodayBuildup([sleep(at(10, 13), at(10, 14))], linear, 0, at(10, 16))?.hours).toBeCloseTo(2);
  });

  it('bends on the research curve', () => {
    const hours = getTodayBuildup([night], curve, 0, at(10, 23))?.hours ?? 0;
    expect(hours).toBeCloseTo(16);
    const noon = getTodayBuildup([night], curve, 0, at(10, 15))?.hours ?? 0;
    expect(noon).toBeGreaterThan(8);
  });
});

describe('getMissedBedtime', () => {
  const bedtime = 23 * 60 + 30;

  it('is the bedtime you are up past, for the night only', () => {
    expect(getMissedBedtime(at(10, 7), bedtime, at(10, 22))).toBeUndefined();
    expect(getMissedBedtime(at(10, 7), bedtime, at(11, 1))).toBe(at(10, 23, 30));
    expect(getMissedBedtime(at(10, 7), bedtime, at(11, 10))).toBeUndefined();
    expect(getMissedBedtime(at(11, 1), bedtime, at(11, 3))).toBeUndefined();
  });
});
