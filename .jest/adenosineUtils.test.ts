import type { BehaviorEntry } from '../src/types/behavior';
import {
  type AdenosineSleep,
  DEFAULT_ADENOSINE_SETTINGS,
  describeAdenosineData,
  fallAsleep,
  formatAdenosineHours,
  formatRedSince,
  getAdenosineSleeps,
  getAdenosineTone,
  getChartStart,
  getCurveCeiling,
  getRestedHours,
  getTonightBuildup,
  hoursAwakeTo,
  hoursOfSleepToClear,
  riseAwake,
  simulateAdenosine,
} from '../src/utils/adenosine-utils';

const H = 3_600_000;
const T0 = new Date(2026, 11, 3, 23, 0, 0).getTime();
const settings = { ...DEFAULT_ADENOSINE_SETTINGS, model: 'linear' as const };
const curve = { ...DEFAULT_ADENOSINE_SETTINGS, model: 'curve' as const };

const sleep = (startH: number, endH: number, asleepHours = endH - startH): AdenosineSleep => ({
  start: T0 + startH * H,
  end: T0 + endH * H,
  asleepHours,
  behaviorId: 'sleep',
  logId: `${startH}`,
});

describe('simulateAdenosine (straight line)', () => {
  it('has no level without sleep', () => {
    expect(simulateAdenosine([], settings, T0).hours).toBeUndefined();
  });

  it('8h of sleep clears a full 16h day, then builds 1h per hour awake', () => {
    const state = simulateAdenosine([sleep(0, 8)], settings, T0 + 18 * H);
    expect(state.leftover).toBe(0);
    expect(state.wokeAt).toBe(T0 + 8 * H);
    expect(state.hours).toBeCloseTo(10);
    expect(state.hitMaxAt).toBeUndefined();
    expect(state.sleepToClearMs).toBeCloseTo(5 * H);
  });

  it('carries leftover from a short night and keeps counting past the max', () => {
    // 16h at 23:00, 8h sleep -> 0 at 07:00; awake 19h -> 19h at 02:00; 6h sleep clears 12h -> 7h at 08:00.
    const state = simulateAdenosine([sleep(0, 8), sleep(27, 33)], settings, T0 + 43.5 * H);
    expect(state.sleeps[0].before).toBeCloseTo(19);
    expect(state.leftover).toBeCloseTo(7);
    expect(state.hours).toBeCloseTo(17.5);
    expect(state.hitMaxAt).toBe(T0 + 42 * H);
    expect(state.sleepToClearMs).toBeCloseTo(8.75 * H);
  });

  it('uses time asleep, skips naps when asked, and counts overlapping logs once', () => {
    const restless = simulateAdenosine([sleep(0, 8, 6)], settings, T0 + 8 * H);
    expect(restless.hours).toBeCloseTo(4);
    const naps = [sleep(0, 8), sleep(14, 15)];
    expect(simulateAdenosine(naps, settings, T0 + 16 * H).hours).toBeCloseTo(5);
    expect(simulateAdenosine(naps, { ...settings, countNaps: false }, T0 + 16 * H).hours).toBeCloseTo(8);
    const overlap = simulateAdenosine([sleep(0, 8), sleep(4, 8)], settings, T0 + 8 * H);
    expect(overlap.sleeps).toHaveLength(1);
  });

  it('adds a point where buildup hits zero mid-sleep', () => {
    const state = simulateAdenosine([sleep(0, 10)], settings, T0 + 10 * H);
    expect(state.points.some(point => point.hours === 0 && point.ts === T0 + 8 * H)).toBe(true);
  });
});

describe('red since', () => {
  it('goes back past short sleeps that never brought it under the max', () => {
    // 16h at 23:00, 8h -> 0 at 07:00; red again at 23:00 (T0+24h); 2h naps don't clear it.
    const state = simulateAdenosine([sleep(0, 8), sleep(30, 32), sleep(40, 42)], settings, T0 + 44 * H);
    expect(state.hours).toBeGreaterThan(16);
    expect(state.hitMaxAt).toBe(T0 + 24 * H);
  });

  it('formats how long ago', () => {
    const clock = () => '11:00 PM';
    const length = (ms: number) => `${ms / H}h`;
    expect(formatRedSince(T0, T0 + 3 * H, clock, length)).toBe('3h ago');
    expect(formatRedSince(T0, T0 + 51 * H, clock, length)).toBe('Thu 11:00 PM · 51h ago');
  });

  it('is today when the last sleep brought it under the max', () => {
    const state = simulateAdenosine([sleep(0, 8), sleep(27, 33)], settings, T0 + 43.5 * H);
    expect(state.hitMaxAt).toBe(T0 + 42 * H);
  });
});

describe('unlogged sleep', () => {
  it('a gap over 2 days adds 48h awake to what had built up, not the whole gap or a restart', () => {
    // 4h of sleep leaves 8h; 192h unlogged counts as 48h.
    const state = simulateAdenosine([sleep(0, 4), sleep(196, 204)], settings, T0 + 204 * H);
    expect(state.sleeps[0].before).toBeCloseTo(56);
    expect(state.hours).toBeCloseTo(40);
    expect(state.hitMaxAt).toBe(T0 + 156 * H);
    const onCurve = simulateAdenosine([sleep(0, 4), sleep(196, 204)], curve, T0 + 204 * H);
    expect(onCurve.sleeps[0].before).toBeCloseTo(riseAwake(fallAsleep(16, 4, curve), 48, curve));
    // No curve points are drawn inside the gap.
    expect(onCurve.points.filter(point => point.ts > T0 + 4 * H && point.ts < T0 + 196 * H)).toEqual([]);
  });

  it('has no level when the last sleep is over 2 days old', () => {
    const state = simulateAdenosine([sleep(0, 8)], settings, T0 + 60 * H);
    expect(state.hours).toBeUndefined();
    expect(state.sleeps).toHaveLength(1);
  });
});

describe('simulateAdenosine (research curve)', () => {
  it('is the default', () => {
    expect(DEFAULT_ADENOSINE_SETTINGS.model).toBe('curve');
  });

  it('builds from 0 to the max in max hours, then slows and levels off', () => {
    expect(riseAwake(0, 16, curve)).toBeCloseTo(16);
    expect(riseAwake(0, 40, curve)).toBeLessThan(25);
    expect(riseAwake(0, 1000, curve)).toBeCloseTo(getCurveCeiling(16));
  });

  it('a full night from the max lands on the rested line, and extra sleep barely helps', () => {
    const rested = getRestedHours(curve);
    expect(fallAsleep(16, 8, curve)).toBeCloseTo(rested);
    expect(rested).toBeGreaterThan(2);
    expect(rested).toBeLessThan(3);
    expect(fallAsleep(16, 8, curve) - fallAsleep(16, 10, curve)).toBeLessThan(1.5);
  });

  it('asks for less sleep after a shorter day', () => {
    expect(hoursOfSleepToClear(16, curve)).toBeCloseTo(8);
    expect(hoursOfSleepToClear(10, curve)).toBeLessThan(6.5);
    expect(hoursOfSleepToClear(20, curve)).toBeLessThan(9.5);
    expect(hoursOfSleepToClear(1, curve)).toBe(0);
  });

  it('round-trips hours awake to a level, and the max is never out of reach', () => {
    expect(hoursAwakeTo(5, riseAwake(5, 7, curve), curve)).toBeCloseTo(7);
    expect(hoursAwakeTo(0, 100, curve)).toBe(Number.POSITIVE_INFINITY);
  });

  it('simulates a night and the day after', () => {
    const state = simulateAdenosine([sleep(0, 8)], curve, T0 + 18 * H);
    expect(state.leftover).toBeCloseTo(getRestedHours(curve));
    expect(state.hours).toBeCloseTo(riseAwake(getRestedHours(curve), 10, curve));
    expect(state.redAt).toBeGreaterThan(T0 + 18 * H);
    expect(state.points.length).toBeGreaterThan(20);
  });
});

describe('getAdenosineSleeps', () => {
  it('reads logs of behaviours that refill Brain Energy by duration', () => {
    const behaviors = [
      {
        id: 'sleep',
        name: 'Sleep',
        logs: [
          { id: 'a', timestamp: T0, endTimestamp: T0 + 8 * H, sleep: { asleepMinutes: 420 } },
          { id: 'b', timestamp: T0 + 20 * H },
        ],
      },
      { id: 'run', name: 'Run', logs: [{ id: 'c', timestamp: T0, endTimestamp: T0 + H }] },
    ] as unknown as BehaviorEntry[];
    const energy = { refills: { sleep: { mode: 'duration' as const, fullMinutes: 480 } } };
    const sleeps = getAdenosineSleeps(behaviors, energy, T0 - H, true);
    expect(sleeps).toHaveLength(1);
    expect(sleeps[0].asleepHours).toBe(7);
    expect(getAdenosineSleeps(behaviors, energy, T0 - H, false)[0].asleepHours).toBe(8);
  });
});

describe('display', () => {
  it('formats to half hours and picks a tone', () => {
    expect(formatAdenosineHours(17.5)).toBe('17.5h');
    expect(formatAdenosineHours(8.1)).toBe('8h');
    expect(getAdenosineTone(11, 16)).toBe('good');
    expect(getAdenosineTone(12, 16)).toBe('low');
    expect(getAdenosineTone(16, 16)).toBe('craving');
  });
});

describe('describeAdenosineData', () => {
  const fmt = (ts: number) => `${(ts - T0) / H}`;
  it('says what was read and how the latest gap was counted', () => {
    const state = simulateAdenosine([sleep(0, 8), sleep(100, 108)], settings, T0 + 110 * H);
    expect(describeAdenosineData(state, fmt)).toBe(
      'Read 2 sleeps since 0. Counting from the oldest one (starts at the max). No sleep logged 8 – 100: counted as 48h awake.',
    );
    const plain = simulateAdenosine([sleep(0, 8)], settings, T0 + 10 * H);
    expect(describeAdenosineData(plain, fmt)).toBe(
      'Read 1 sleep since 0. Counting from the oldest one (starts at the max).',
    );
  });
});

describe('getChartStart', () => {
  it('starts at the window when data covers it', () => {
    expect(getChartStart(100, 50)).toBe(100);
    expect(getChartStart(100)).toBe(100);
  });
  it('starts at the first point when data begins later', () => {
    expect(getChartStart(100, 160)).toBe(160);
  });
});

describe('getTonightBuildup', () => {
  const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
  const bedtime = 23 * 60 + 30;

  it('counts on from now to the next usual bedtime', () => {
    const tonight = getTonightBuildup({ hours: 7, wokeAt: at(10, 7) }, bedtime, settings, at(10, 14));
    expect(tonight?.at).toBe(at(10, 23, 30));
    expect(tonight?.hours).toBeCloseTo(16.5);
  });

  it('rises slower on the research curve', () => {
    const line = getTonightBuildup({ hours: 14, wokeAt: at(10, 7) }, bedtime, settings, at(10, 14));
    const bend = getTonightBuildup({ hours: 14, wokeAt: at(10, 7) }, bedtime, curve, at(10, 14));
    expect(bend?.hours).toBeLessThan(line?.hours ?? 0);
    expect(bend?.hours).toBeGreaterThan(14);
  });

  it('handles a bedtime after midnight', () => {
    expect(getTonightBuildup({ hours: 7, wokeAt: at(10, 7) }, 90, settings, at(10, 14))?.at).toBe(at(11, 1, 30));
  });

  it('has nothing while you are up past bedtime, until the next day or after a sleep', () => {
    const late = { hours: 17, wokeAt: at(10, 7) };
    expect(getTonightBuildup(late, bedtime, settings, at(11, 1))).toBeUndefined();
    expect(getTonightBuildup(late, bedtime, settings, at(11, 10))?.at).toBe(at(11, 23, 30));
    expect(getTonightBuildup({ hours: 3, wokeAt: at(11, 1) }, bedtime, settings, at(11, 3))?.at).toBe(at(11, 23, 30));
  });

  it('has nothing without a level', () => {
    expect(getTonightBuildup({}, bedtime, settings, at(10, 14))).toBeUndefined();
  });
});
