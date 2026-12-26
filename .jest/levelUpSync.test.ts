import type { BehaviorEntry, LogEntry } from '../src/types/behavior';
import { mergeRecord, onlyDeviceOnlyChange, splitStore } from '../src/utils/cloud-sync-records';
import {
  detectLevelUps,
  mergeSyncedLevels,
  sameSyncedLevels,
  syncedLevelsOf,
  withSyncedLevels,
} from '../src/utils/level-up-utils';
import { cumulativeXpForLevel, getRankLevel } from '../src/utils/xp-utils';

// A rank up shown on one device (phone or web) must not show again on the other once the logs sync over.
const NOW = 1_700_000_000_000;
const options = { now: NOW, dayCutoffHour: 0 };

function log(id: string, minutes: number): LogEntry {
  const timestamp = NOW - 60 * 60_000;
  return { id, timestamp, endTimestamp: timestamp + minutes * 60_000 } as LogEntry;
}

const behavior = (logs: LogEntry[]): BehaviorEntry =>
  ({
    id: 'b1',
    name: 'Run',
    type: 'neutral',
    categoryId: 'fun',
    lastTimestamp: null,
    metadata: {},
    logs,
    cooldownMinutes: 0,
    xpEnabled: true,
  }) as BehaviorEntry;

describe('rank up seen across devices', () => {
  const before = behavior([log('a', 20)]);
  const after = behavior([log('a', 20), log('b', 30)]);
  const oldLevel = getRankLevel(20);
  const newLevel = getRankLevel(50);

  it('the phone celebrates and syncs the new level', () => {
    expect(newLevel).toBeGreaterThan(oldLevel);
    const phone = detectLevelUps([after], { b1: { level: oldLevel, xp: 20 } }, { ...options, previous: [before] });
    expect(phone.events).toHaveLength(1);
    expect(syncedLevelsOf(phone.seen)).toEqual({ b1: newLevel });
  });

  it('the web, with the synced level, does not celebrate the same logs again', () => {
    const webSeen = withSyncedLevels({ b1: { level: oldLevel, xp: 20 } }, { b1: newLevel });
    expect(webSeen.b1.level).toBe(newLevel);
    expect(detectLevelUps([after], webSeen, { ...options, previous: [before] }).events).toEqual([]);
    expect(detectLevelUps([after], webSeen, { ...options, rebase: true }).events).toEqual([]);
  });

  it('still celebrates on a device whose synced level is behind', () => {
    const seen = withSyncedLevels({}, { b1: oldLevel });
    expect(seen.b1).toEqual({ level: oldLevel, xp: cumulativeXpForLevel(oldLevel) });
    expect(detectLevelUps([after], seen, { ...options, previous: [before] }).events).toHaveLength(1);
  });

  it('a lower synced level never lowers the level seen here', () => {
    const seen = { b1: { level: 3, xp: 200 } };
    expect(withSyncedLevels(seen, { b1: 1 })).toBe(seen);
    expect(withSyncedLevels(seen, undefined)).toBe(seen);
  });

  it('compares and merges synced levels, the higher one winning', () => {
    expect(sameSyncedLevels({ a: 1 }, { a: 1 })).toBe(true);
    expect(sameSyncedLevels({ a: 1 }, { a: 2 })).toBe(false);
    expect(sameSyncedLevels(undefined, {})).toBe(true);
    expect(mergeSyncedLevels({ levels: { a: 1, b: 4 } }, { levels: { a: 3, c: 2 } }).levels).toEqual({
      a: 3,
      b: 4,
      c: 2,
    });
  });
});

describe('level-up store in cloud sync', () => {
  const stored = (levels: Record<string, number>, xp = 10) =>
    JSON.stringify({
      state: { seen: { b1: { level: 1, xp } }, levels, queue: [{ behaviorId: 'b1' }], wakeRuleKey: 'k' },
      version: 0,
    });

  it('sends only the levels', () => {
    const [rest] = splitStore('recupero-level-up', stored({ b1: 2 }));
    expect(JSON.parse(rest.data ?? '').state).toEqual({ levels: { b1: 2 } });
  });

  it('an XP-only change does not start a sync', () => {
    const levels = { b1: 1 };
    expect(onlyDeviceOnlyChange('recupero-level-up', { seen: {}, levels }, { seen: { b1: 1 }, levels })).toBe(true);
    expect(onlyDeviceOnlyChange('recupero-level-up', { seen: {}, levels: { b1: 2 } }, { seen: {}, levels })).toBe(
      false,
    );
  });

  it('a clash keeps the higher level of each behavior', () => {
    const [mine] = splitStore('recupero-level-up', stored({ b1: 2, b2: 5 }));
    const [theirs] = splitStore('recupero-level-up', stored({ b1: 3 }));
    const merged = mergeRecord(mine, theirs);
    expect(JSON.parse(merged.data ?? '').state.levels).toEqual({ b1: 3, b2: 5 });
  });
});
