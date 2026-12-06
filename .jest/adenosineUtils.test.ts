import type { BehaviorEntry } from '../src/types/behavior';
import {
  type AdenosineSleep,
  DEFAULT_ADENOSINE_SETTINGS,
  formatAdenosineHours,
  getAdenosineSleeps,
  getAdenosineTone,
  simulateAdenosine,
} from '../src/utils/adenosine-utils';

const H = 3_600_000;
const T0 = new Date(2026, 11, 3, 23, 0, 0).getTime();
const settings = DEFAULT_ADENOSINE_SETTINGS;

const sleep = (startH: number, endH: number, asleepHours = endH - startH): AdenosineSleep => ({
  start: T0 + startH * H,
  end: T0 + endH * H,
  asleepHours,
  behaviorId: 'sleep',
  logId: `${startH}`,
});

describe('simulateAdenosine', () => {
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
