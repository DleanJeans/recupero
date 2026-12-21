import type { BehaviorEntry } from '../src/types/behavior';
import { nextSyncedMark, SYNCED_MARK_STEP_MS } from '../src/utils/app-usage-utils';

vi.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: vi.fn(async () => null), setItem: vi.fn(async () => undefined), removeItem: vi.fn() },
}));

import { useBehaviorStore } from '../src/store/behavior-store';

const MIN = 60_000;

describe('nextSyncedMark', () => {
  it('moves the mark when the sync added or grew a log', () => {
    expect(nextSyncedMark(100, 105, true)).toBe(105);
  });
  it('keeps the mark when nothing new was logged and it is less than an hour behind', () => {
    expect(nextSyncedMark(100, 100 + SYNCED_MARK_STEP_MS - 1, false)).toBe(100);
  });
  it('moves the mark once it falls an hour behind, so the next read stays short', () => {
    expect(nextSyncedMark(100, 100 + SYNCED_MARK_STEP_MS, false)).toBe(100 + SYNCED_MARK_STEP_MS);
  });
  it('never moves the mark back', () => {
    expect(nextSyncedMark(500, 100, true)).toBe(500);
  });
});

describe('applyAppUsageSessions', () => {
  const tracked = (syncedUntil: number) =>
    ({
      id: 'yt',
      name: 'YouTube',
      logs: [{ id: 'a', timestamp: 0, endTimestamp: 10 * MIN, metadata: {}, source: 'app-usage' }],
      autoTrackApp: { packageName: 'com.google.android.youtube', label: 'YouTube', syncedUntil },
    }) as unknown as BehaviorEntry;
  const untracked = { id: 'walk', name: 'Walk', logs: [] } as unknown as BehaviorEntry;

  it('keeps the same objects when nothing new was used, so nothing redraws or saves', () => {
    const behaviors = [tracked(20 * MIN), untracked];
    useBehaviorStore.setState({ behaviors });
    useBehaviorStore.getState().applyAppUsageSessions([], [], 30 * MIN);
    expect(useBehaviorStore.getState().behaviors[0]).toBe(behaviors[0]);
    expect(useBehaviorStore.getState().behaviors[1]).toBe(behaviors[1]);
  });

  it('logs new use and moves the mark', () => {
    useBehaviorStore.setState({ behaviors: [tracked(20 * MIN)] });
    useBehaviorStore
      .getState()
      .applyAppUsageSessions(
        [{ packageName: 'com.google.android.youtube', start: 40 * MIN, end: 50 * MIN }],
        [],
        55 * MIN,
      );
    const b = useBehaviorStore.getState().behaviors[0];
    expect(b.logs).toHaveLength(2);
    expect(b.autoTrackApp?.syncedUntil).toBe(55 * MIN);
  });

  it('logs a session the next time even when an earlier sync left the mark behind', () => {
    useBehaviorStore.setState({ behaviors: [tracked(20 * MIN)] });
    const apply = useBehaviorStore.getState().applyAppUsageSessions;
    apply([], [], 30 * MIN);
    expect(useBehaviorStore.getState().behaviors[0].autoTrackApp?.syncedUntil).toBe(20 * MIN);
    apply([{ packageName: 'com.google.android.youtube', start: 25 * MIN, end: 29 * MIN }], [], 35 * MIN);
    const b = useBehaviorStore.getState().behaviors[0];
    expect(b.logs.map(l => [l.timestamp, l.endTimestamp])).toEqual([
      [0, 10 * MIN],
      [25 * MIN, 29 * MIN],
    ]);
    expect(b.autoTrackApp?.syncedUntil).toBe(35 * MIN);
  });
});
