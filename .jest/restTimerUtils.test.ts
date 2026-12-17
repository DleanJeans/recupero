import type { BehaviorEntry, Category, LogEntry } from '../src/types/behavior';
import {
  adjustRestSession,
  buildRestSession,
  findRestTrigger,
  formatRestClock,
  getBehaviorRestMode,
  getBehaviorRestSeconds,
  getNextSetNumber,
  getRestPhase,
  getRestTakenSec,
  parseRestInput,
  REST_GO_MS,
  REST_OVER_MAX_MS,
  type RestSession,
  splitRestSeconds,
} from '../src/utils/rest-timer-utils';

const NOW = new Date(2026, 11, 15, 10, 0, 0).getTime();
const workout: Category = { id: 'w', name: 'Workout', emoji: '🏋️', restTimer: { seconds: 90 } };
const food: Category = { id: 'f', name: 'Food', emoji: '🍜' };
const categories = [workout, food];

function behavior(id: string, extra: Partial<BehaviorEntry> = {}): BehaviorEntry {
  return {
    id,
    name: id,
    type: 'desirable',
    lastTimestamp: null,
    metadata: {},
    logs: [],
    cooldownMinutes: 0,
    categoryId: 'w',
    ...extra,
  };
}
const log = (id: string, timestamp: number, extra: Partial<LogEntry> = {}): LogEntry => ({ id, timestamp, ...extra });
const withLogs = (b: BehaviorEntry, logs: LogEntry[]) => ({ ...b, logs });

describe('getBehaviorRestSeconds', () => {
  it('inherits the category, uses its own length, or is off', () => {
    expect(getBehaviorRestSeconds(behavior('a'), categories)).toBe(90);
    expect(getBehaviorRestSeconds(behavior('a', { restTimer: { seconds: 180 } }), categories)).toBe(180);
    expect(getBehaviorRestSeconds(behavior('a', { restTimer: false }), categories)).toBeUndefined();
    expect(getBehaviorRestSeconds(behavior('a', { categoryId: 'f' }), categories)).toBeUndefined();
    // Off by default: only a category with the rest timer on turns it on, even with an own length.
    expect(getBehaviorRestSeconds(behavior('a', { categoryId: 'f', restTimer: { seconds: 60 } }), categories)).toBe(
      undefined,
    );
    expect(getBehaviorRestSeconds(behavior('a', { categoryId: undefined }), categories)).toBeUndefined();
  });
});

describe('behavior form toggle', () => {
  it('reads the mode against the category', () => {
    expect(getBehaviorRestMode(undefined, 90)).toBe('inherit');
    expect(getBehaviorRestMode(undefined, undefined)).toBe('off');
    expect(getBehaviorRestMode({ seconds: 60 }, 90)).toBe('own');
    expect(getBehaviorRestMode({ seconds: 60 }, undefined)).toBe('off');
    expect(getBehaviorRestMode(false, 90)).toBe('off');
  });
  it('parses typed minutes and seconds, kept between 5 s and 60 min', () => {
    expect(parseRestInput('3', '15')).toBe(195);
    expect(parseRestInput('', '45')).toBe(45);
    expect(parseRestInput('2', '')).toBe(120);
    expect(parseRestInput('0', '2')).toBe(5);
    expect(parseRestInput('99', '99')).toBe(3600);
    expect(parseRestInput('', '')).toBeUndefined();
    expect(parseRestInput('x', '1')).toBeUndefined();
    expect(splitRestSeconds(195)).toEqual({ minutes: '3', seconds: '15' });
  });
});

describe('formatRestClock', () => {
  it('shows m:ss without a sign', () => {
    expect(formatRestClock(90)).toBe('1:30');
    expect(formatRestClock(5.4)).toBe('0:05');
    expect(formatRestClock(-12)).toBe('0:12');
    expect(formatRestClock(300)).toBe('5:00');
  });
});

describe('phases', () => {
  const session: RestSession = { behaviorId: 'a', startedAt: NOW, endsAt: NOW + 90_000, totalSec: 90 };
  it('goes rest → go → over → done', () => {
    expect(getRestPhase(session, NOW + 1000)).toBe('rest');
    expect(getRestPhase(session, NOW + 90_000)).toBe('go');
    expect(getRestPhase(session, NOW + 90_000 + REST_GO_MS)).toBe('over');
    expect(getRestPhase(session, NOW + 90_000 + REST_OVER_MAX_MS)).toBe('done');
    expect(getRestPhase(undefined, NOW)).toBe('done');
  });
  it('measures the rest taken while it still shows', () => {
    expect(getRestTakenSec(session, NOW + 102_400)).toBe(102);
    expect(getRestTakenSec(session, NOW + 90_000 + REST_OVER_MAX_MS)).toBeUndefined();
    expect(getRestTakenSec(undefined, NOW)).toBeUndefined();
  });
  it('−15 / +15 move the end, never before now, and +15 after the end restarts from now', () => {
    expect(adjustRestSession(session, 15, NOW).endsAt).toBe(NOW + 105_000);
    expect(adjustRestSession(session, 15, NOW).totalSec).toBe(105);
    expect(adjustRestSession(session, -15, NOW + 85_000).endsAt).toBe(NOW + 86_000);
    expect(adjustRestSession(session, 15, NOW + 120_000).endsAt).toBe(NOW + 135_000);
  });
});

describe('findRestTrigger', () => {
  const bench = behavior('bench');
  const squat = behavior('squat', { restTimer: { seconds: 180 } });
  const run = behavior('run', { restTimer: false });
  const noodles = behavior('noodles', { categoryId: 'f' });
  const before = [bench, squat, run, noodles];

  it('starts on a new log made now', () => {
    const after = [withLogs(bench, [log('l1', NOW - 5000)]), squat, run, noodles];
    expect(findRestTrigger(before, after, categories, NOW)).toMatchObject({
      behaviorId: 'bench',
      logId: 'l1',
      seconds: 90,
    });
  });
  it('ignores behaviours with it off, old or back-dated logs, auto-tracked logs and edits', () => {
    expect(findRestTrigger(before, [bench, squat, withLogs(run, [log('r', NOW)]), noodles], categories, NOW)).toBe(
      undefined,
    );
    expect(findRestTrigger(before, [bench, squat, run, withLogs(noodles, [log('n', NOW)])], categories, NOW)).toBe(
      undefined,
    );
    expect(
      findRestTrigger(before, [withLogs(bench, [log('old', NOW - 3_600_000)]), squat, run, noodles], categories, NOW),
    ).toBeUndefined();
    expect(
      findRestTrigger(
        before,
        [withLogs(bench, [log('auto', NOW, { source: 'app-usage' })]), squat, run, noodles],
        categories,
        NOW,
      ),
    ).toBeUndefined();
    const logged = [withLogs(bench, [log('l1', NOW)]), squat, run, noodles];
    const edited = [withLogs(bench, [log('l1', NOW, { restSec: 80 })]), squat, run, noodles];
    expect(findRestTrigger(logged, edited, categories, NOW)).toBeUndefined();
  });
  it('a timed set (Plank) counts from its end', () => {
    const after = [withLogs(bench, [log('p', NOW - 60_000, { endTimestamp: NOW - 1000 })]), squat, run, noodles];
    expect(findRestTrigger(before, after, categories, NOW)?.logId).toBe('p');
  });
  it('a stack of sets starts one rest with the longest length', () => {
    const after = [withLogs(bench, [log('b', NOW)]), withLogs(squat, [log('s', NOW)]), run, noodles];
    expect(findRestTrigger(before, after, categories, NOW)).toMatchObject({ behaviorId: 'squat', seconds: 180 });
  });
});

describe('getNextSetNumber', () => {
  it("counts today's logs", () => {
    const logs = [log('y', NOW - 26 * 3_600_000), log('a', NOW - 600_000), log('b', NOW - 300_000)];
    expect(getNextSetNumber(logs, NOW, 4)).toBe(3);
  });
});

describe('buildRestSession', () => {
  it('counts from the log time, not from when Log was pressed', () => {
    const at = NOW - 40_000;
    const session = buildRestSession({ behaviorId: 'bench', logId: 'l', at, seconds: 90 }, undefined);
    expect(session.startedAt).toBe(at);
    expect(session.endsAt).toBe(at + 90_000);
    expect(getRestPhase(session, NOW)).toBe('rest');
    expect(Math.round((session.endsAt - NOW) / 1000)).toBe(50);
  });
});
