import type { BehaviorEntry } from '../src/types/behavior';
import { getBehaviorFormKey } from '../src/utils/behavior-form-sync-utils';

const base = {
  id: 'b1',
  name: 'Claude',
  type: 'neutral',
  logs: [],
  lastTimestamp: null,
  autoTrackApp: { packageName: 'com.x', label: 'X', syncedUntil: 1 },
} as unknown as BehaviorEntry;

describe('getBehaviorFormKey', () => {
  it('ignores new logs, last timestamp and sync cursors', () => {
    const later = {
      ...base,
      logs: [{ id: 'l1' }],
      lastTimestamp: 5,
      autoTrackApp: { ...base.autoTrackApp!, syncedUntil: 99 },
    } as unknown as BehaviorEntry;
    expect(getBehaviorFormKey(later)).toBe(getBehaviorFormKey(base));
  });

  it('changes when a saved setting changes', () => {
    expect(getBehaviorFormKey({ ...base, type: 'desirable' })).not.toBe(getBehaviorFormKey(base));
  });
});
