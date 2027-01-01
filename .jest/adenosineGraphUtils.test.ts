import type { BehaviorEntry } from '../src/types/behavior';
import {
  getLastNightStart,
  getNewestSyncedEnd,
  getNewSleepStart,
  getReplayShare,
  getTonightLines,
  MIN_REPLAY_SHARE,
} from '../src/utils/adenosine-graph-utils';
import { DEFAULT_ADENOSINE_SETTINGS, getAdenosineSleeps, simulateAdenosine } from '../src/utils/adenosine-utils';
import { onlyDeviceOnlyChange } from '../src/utils/cloud-sync-records';

const H = 3_600_000;
const T0 = new Date(2026, 11, 3, 23, 0, 0).getTime();
const sleep = (startH: number, endH: number, synced = true) => ({
  start: T0 + startH * H,
  end: T0 + endH * H,
  ...(synced && { synced }),
});

import { movingAverageTrend } from '../src/utils/chart-utils';

describe('getLastNightStart', () => {
  it('has nothing without sleep', () => {
    expect(getLastNightStart([])).toBeUndefined();
  });

  it('skips the naps after the night, which play with it', () => {
    expect(getLastNightStart([sleep(38, 39), sleep(24, 32), sleep(0, 8)])).toBe(T0 + 24 * H);
  });

  it('goes back over a short time awake in the night', () => {
    expect(getLastNightStart([sleep(28, 32), sleep(24, 27), sleep(0, 8)])).toBe(T0 + 24 * H);
  });

  it('takes the latest nap when there are only naps', () => {
    expect(getLastNightStart([sleep(24, 25), sleep(0, 1)])).toBe(T0 + 24 * H);
  });
});

describe('getNewSleepStart', () => {
  const sleeps = [sleep(48, 56), sleep(24, 32), sleep(0, 8)];

  it('is last night the first time', () => {
    expect(getNewSleepStart(sleeps, undefined)).toBe(T0 + 48 * H);
  });

  it('is nothing once the newest sleep was shown, however often it syncs', () => {
    expect(getNewSleepStart(sleeps, getNewestSyncedEnd(sleeps))).toBeUndefined();
  });

  it('starts at the oldest of several new nights', () => {
    expect(getNewSleepStart(sleeps, T0 + 8 * H)).toBe(T0 + 24 * H);
  });

  it('plays a night again when a later sync makes it longer', () => {
    expect(getNewSleepStart([sleep(48, 57), ...sleeps.slice(1)], T0 + 56 * H)).toBe(T0 + 48 * H);
  });

  it('leaves out sleep logged by hand or by a running timer', () => {
    expect(getNewSleepStart([sleep(72, 80, false), ...sleeps], T0 + 56 * H)).toBeUndefined();
    expect(getNewSleepStart([sleep(0, 8, false)], undefined)).toBeUndefined();
  });

  it('leaves out older sleep imported later', () => {
    expect(getNewSleepStart([...sleeps, sleep(-48, -40)], T0 + 56 * H)).toBeUndefined();
  });
});

describe('getReplayShare', () => {
  it('keeps the lines before the night still', () => {
    expect(getReplayShare(80, 0, 100)).toBeCloseTo(0.8);
    expect(getReplayShare(-5, 0, 100)).toBe(0);
  });

  it('always leaves enough to see move on a long look-back', () => {
    expect(getReplayShare(99.9, 0, 100)).toBe(1 - MIN_REPLAY_SHARE);
  });
});

describe('synced sleeps', () => {
  const behavior = {
    id: 'sleep',
    categoryId: 'rest',
    logs: [
      { id: 'hand', timestamp: T0, endTimestamp: T0 + 4 * H },
      { id: 'band', timestamp: T0 + H, endTimestamp: T0 + 8 * H, sleep: { asleepMinutes: 400 } },
      { id: 'nap', timestamp: T0 + 15 * H, endTimestamp: T0 + 16 * H },
    ],
  } as unknown as BehaviorEntry;
  const energy = { refills: { sleep: { mode: 'duration' } }, categoryRefills: {} } as never;

  it('marks the ones with wearable details, also once merged with a log made by hand', () => {
    const read = getAdenosineSleeps([behavior], energy, 0, true);
    expect(read.map(item => item.synced)).toEqual([undefined, true, undefined]);
    const { sleeps } = simulateAdenosine(read, DEFAULT_ADENOSINE_SETTINGS, T0 + 20 * H);
    expect(sleeps.map(item => item.synced)).toEqual([undefined, true]);
  });
});

it('remembering the sleep shown starts no Cloud sync', () => {
  expect(onlyDeviceOnlyChange('recupero-adenosine', { maxHours: 16, seenSleepEnd: 2 }, { maxHours: 16 })).toBe(true);
  expect(onlyDeviceOnlyChange('recupero-adenosine', { maxHours: 18 }, { maxHours: 16 })).toBe(false);
});

describe('getTonightLines', () => {
  const H = 3_600_000;
  const linear = { model: 'linear' as const, maxHours: 16, clearPerHour: 2 };
  // Three days of 16h up, 8h asleep, then 7h up until now.
  const line = [0, 1, 2].flatMap(day => [
    { x: day * 24 * H, y: 0 },
    { x: (day * 24 + 16) * H, y: 16 },
  ]);
  line.push({ x: 72 * H, y: 0 }, { x: 79 * H, y: 7 });
  const trend = movingAverageTrend(line, 24 * H);
  const now = 79 * H;
  const bed = 88 * H;

  it('carries both lines on from where they are now, up to bedtime', () => {
    const tonight = getTonightLines(line, trend, bed, linear);
    expect(tonight.line[0]).toEqual({ x: now, y: 7 });
    expect(tonight.line.at(-1)?.x).toBe(bed);
    expect(tonight.line.at(-1)?.y).toBeCloseTo(16);
    expect(tonight.trend[0].x).toBe(now);
    expect(tonight.trend[0].y).toBeCloseTo(trend[trend.length - 1].y);
    expect(tonight.trend.at(-1)?.x).toBe(bed);
    expect(tonight.trend.at(-1)?.y).toBeGreaterThan(tonight.trend[0].y);
  });

  it('bends on the research curve', () => {
    const { line: ahead } = getTonightLines(line, trend, bed, { ...linear, model: 'curve' });
    const first = ahead[1].y - ahead[0].y;
    const last = ahead[ahead.length - 1].y - ahead[ahead.length - 2].y;
    expect(last).toBeLessThan(first);
  });

  it('has nothing without a line or once bedtime is here', () => {
    expect(getTonightLines([], [], bed, linear)).toEqual({ line: [], trend: [] });
    expect(getTonightLines(line, trend, now, linear)).toEqual({ line: [], trend: [] });
  });
});
