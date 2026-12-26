import type { BehaviorEntry, LogEntry } from '../src/types/behavior';
import { simulateAdenosine } from '../src/utils/adenosine-utils';
import { toCardioDays, withSyncedCardio } from '../src/utils/cardio-days-utils';
import { dropCrowdedEnds, splitAtBreaks, thinPoints } from '../src/utils/chart-utils';
import { detectLevelUps } from '../src/utils/level-up-utils';
import { comparePausedLast } from '../src/utils/need-pause-utils';
import {
  buildWakeIndex,
  DEFAULT_WAKE_BONUS_SETTINGS,
  getWakeStateAt,
  setWakeIndex,
} from '../src/utils/wake-bonus-utils';
import {
  decayDayIndex,
  getDecayLogCount,
  getDecayXpByGap,
  getLogXp,
  getTimerXp,
  getTimeUntilNextDecay,
  operationalDayIndex,
} from '../src/utils/xp-utils';

const HOUR = 3_600_000;
/** June 2026; the 7th is a Sunday. */
const at = (day: number, hour = 12, minute = 0) => new Date(2026, 5, day, hour, minute).getTime();
const log = (start: number, minutes = 0): LogEntry => ({
  id: `${start}`,
  timestamp: start,
  ...(minutes ? { endTimestamp: start + minutes * 60_000 } : {}),
});
const behavior = (patch: Partial<BehaviorEntry>): BehaviorEntry =>
  ({
    id: 'b',
    name: 'b',
    type: 'desirable',
    xpEnabled: true,
    logs: [],
    lastTimestamp: null,
    ...patch,
  }) as BehaviorEntry;

const sleepBehavior = (logs: LogEntry[]) => behavior({ id: 'sleep', name: 'Sleep', type: 'neutral', logs });
const energy = { refills: { sleep: { mode: 'duration', fullMinutes: 480 } }, categoryRefills: {} };
const useSleeps = (logs: LogEntry[]) =>
  setWakeIndex(buildWakeIndex([sleepBehavior(logs)], energy as never, DEFAULT_WAKE_BONUS_SETTINGS));

afterEach(() => setWakeIndex(undefined));

describe('timer XP', () => {
  it('matches the XP of the log the session saves, wake-up bonus included', () => {
    useSleeps([log(at(9, 23), 8 * 60)]);
    const start = at(10, 7);
    const saved = getLogXp(log(start, 30), behavior({}));
    expect(saved).toBe(60);
    expect(getTimerXp(30 * 60_000, behavior({}), start)).toBe(saved);
  });
});

describe('getting up in the middle of a night', () => {
  it('keeps the bonus for a log made before going back to sleep', () => {
    useSleeps([log(at(9, 23), 8 * 60), log(at(10, 7, 55), 30)]);
    expect(getLogXp(log(at(10, 7, 30), 10), behavior({}))).toBe(20);
    const index = buildWakeIndex(
      [sleepBehavior([log(at(9, 23), 8 * 60), log(at(10, 7, 55), 30)])],
      energy as never,
      DEFAULT_WAKE_BONUS_SETTINGS,
    );
    expect(getWakeStateAt(index, at(10, 3))).toBeUndefined();
  });
});

describe('weekly decay', () => {
  it('judges a week from Sunday to Saturday', () => {
    const b = behavior({
      xpDecay: { every: 2, unit: 'weeks', countBy: 'duration' },
      logs: [log(at(8, 10), 60)],
      lastTimestamp: at(8, 10),
    });
    // Monday's log is still safe on the Thursday and the Saturday of that week.
    expect(getDecayLogCount(b, at(11))).toBe(0);
    expect(getDecayLogCount(b, at(13, 23))).toBe(0);
    expect(getDecayLogCount(b, at(14, 1))).toBe(1);
  });
});

describe('decay countdown', () => {
  const hours = (logs: LogEntry[]) =>
    behavior({
      xpDecay: { every: 7, unit: 'days', countBy: 'duration' },
      logs,
      lastTimestamp: logs[logs.length - 1].timestamp,
    });

  it('runs to the day cut-off while the hour target is not met', () => {
    const next = getTimeUntilNextDecay(hours([log(at(10, 14), 60)]), at(10, 23, 30));
    expect(next?.daysLeft).toBeCloseTo(0.5 / 24, 5);
  });

  it('is hidden once the target is met', () => {
    expect(getTimeUntilNextDecay(hours([log(at(10, 1), 8 * 60)]), at(10, 12))).toBeNull();
  });

  it('ends on the cut-off that takes XP with "then decay every"', () => {
    const b = behavior({
      xpDecay: { every: 1, unit: 'days', periodLength: 3, thenEvery: 1, thenUnit: 'days' },
      logs: [log(at(5, 22))],
      lastTimestamp: at(5, 22),
    });
    for (const now of [at(6), at(9, 12), at(10, 23)]) {
      const lossAt = now + getTimeUntilNextDecay(b, now, 4)!.daysLeft * 24 * HOUR;
      expect(getDecayLogCount(b, lossAt - 60_000, 4)).toBe(getDecayLogCount(b, now, 4));
      if (now < at(8)) expect(getDecayLogCount(b, lossAt + 60_000, 4)).toBeGreaterThan(getDecayLogCount(b, now, 4));
    }
  });
});

describe('XP lost in a gap', () => {
  it('is the XP of the days that gap really took', () => {
    const b = behavior({
      xpDecay: { every: 1, unit: 'days' },
      logs: [log(at(1), 60), log(at(1, 14), 60), log(at(9), 30)],
    });
    expect(getDecayXpByGap(b, at(9, 13)).get(`${at(1, 14)}`)).toBe(120);
  });

  it('is nothing when decay counts hours', () => {
    const b = behavior({
      xpDecay: { every: 7, unit: 'days', countBy: 'duration' },
      logs: [log(at(1), 480), log(at(6), 480)],
    });
    expect(getDecayXpByGap(b, at(6, 23)).size).toBe(0);
  });
});

describe('the wake-up that starts a day', () => {
  const day = (ts: number, cutoff = 4) => decayDayIndex(ts, cutoff) - operationalDayIndex(at(10), cutoff);

  it('ignores a sleep that ends late in the day', () => {
    useSleeps([log(at(10, 13), 3 * 60)]);
    expect(day(at(10, 9))).toBe(0);
    expect(day(at(10, 11))).toBe(0);
  });

  it('counts a wake-up just before the cut-off as the next day', () => {
    useSleeps([log(at(9, 20), 7.5 * 60)]);
    expect(day(at(10, 3, 45))).toBe(0);
    expect(day(at(10, 3))).toBe(-1);
  });
});

describe('levels after sleep is added late', () => {
  it('saves the new level without celebrating when no log was added', () => {
    const b = behavior({ logs: [log(at(10, 7), 20)] });
    useSleeps([log(at(9, 23), 8 * 60)]);
    const seen = { b: { level: 0, xp: 20 } };
    const options = { now: at(10, 12), dayCutoffHour: 0, previous: [b] };
    const result = detectLevelUps([{ ...b }], seen, { ...options, bonusMoved: true });
    expect(result.events).toEqual([]);
    expect(result.seen.b.level).toBe(1);
    expect(detectLevelUps([{ ...b }], seen, options).events).toHaveLength(1);
  });
});

describe('adenosine', () => {
  const sleep = (start: number, end: number, logId: string) => ({
    start,
    end,
    asleepHours: (end - start) / HOUR,
    behaviorId: 'sleep',
    logId,
  });
  const settings = { model: 'curve' as const, maxHours: 16, clearPerHour: 2, countNaps: false };

  it('shows two overlapping logs of one night as one sleep', () => {
    const state = simulateAdenosine(
      [sleep(at(9, 22, 50), at(10, 6, 50), 'fitbit'), sleep(at(9, 23), at(10, 7), 'manual')],
      settings,
      at(10, 12),
    );
    expect(state.sleeps).toHaveLength(1);
    expect(state.sleeps[0].end).toBe(at(10, 7));
  });

  it('marks where the count restarts after an unlogged stretch', () => {
    const state = simulateAdenosine(
      [sleep(at(1, 23), at(2, 7), 'a'), sleep(at(6, 23), at(7, 7), 'b')],
      settings,
      at(7, 12),
    );
    expect(state.points.filter(point => point.restart).map(point => point.ts)).toEqual([at(6, 23)]);
  });
});

describe('chart lines', () => {
  it('keeps every peak and low when thinning', () => {
    const points = Array.from({ length: 1000 }, (_, x) => ({ x, y: x % 2 === 0 ? 16 : 0 }));
    const ys = thinPoints(points, 360).map(point => point.y);
    expect(ys.length).toBeLessThanOrEqual(600);
    expect(new Set(ys)).toEqual(new Set([0, 16]));
  });

  it('splits at breaks and drops crowded end labels', () => {
    expect(splitAtBreaks([{ breakBefore: false }, {}, { breakBefore: true }]).map(part => part.length)).toEqual([2, 1]);
    const labels = [{ center: 22 }, { center: 28 }, { center: 80 }, { center: 130 }, { center: 134 }];
    expect(dropCrowdedEnds(labels, 24).map(label => label.center)).toEqual([28, 80, 130]);
  });
});

describe('health', () => {
  it('syncs Cardio days and keeps unchanged ones as they were', () => {
    const first = toCardioDays({ '2026-06-10': 20 });
    const next = toCardioDays({ '2026-06-10': 20, '2026-06-11': 5 }, first);
    expect(next[0]).toBe(first[0]);
    expect(withSyncedCardio({ '2026-06-11': 8 }, next)).toEqual({ '2026-06-10': 20, '2026-06-11': 8 });
  });

  it('lists a paused need after the others', () => {
    const needs = [{ level: 5, pause: { start: 0 } }, { level: 60 }, { level: 30 }];
    expect(needs.sort(comparePausedLast).map(need => need.level)).toEqual([30, 60, 5]);
  });
});
