vi.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: vi.fn(async () => null), setItem: vi.fn(async () => undefined), removeItem: vi.fn() },
}));

import { useTimerStore } from '../src/store/timer-store';
import type { BehaviorEntry, Category } from '../src/types/behavior';
import { formatSprintClock, getPendingSprints } from '../src/utils/sprint-time';
import {
  buildSprintLogMetadata,
  getInitialSprintCount,
  getSprintCountField,
  getSprintScores,
  isTwoMinuteOn,
  stepSprintCount,
} from '../src/utils/sprint-utils';

const category: Category = {
  id: 'workout',
  name: 'Workout',
  emoji: '🏋️',
  metadataFields: [
    { key: 'weight', label: 'Weight', calculation: 'manual' },
    { key: 'reps', label: 'Reps', calculation: 'manual' },
  ],
  twoMinute: {},
};

const behavior = (extra: Partial<BehaviorEntry> = {}): BehaviorEntry =>
  ({ id: 'push', name: 'Push-ups', categoryId: 'workout', logs: [], ...extra }) as unknown as BehaviorEntry;

describe('2-minute timer switch and count field', () => {
  it('is on unless the behavior or its category switches it off', () => {
    const plain = { ...category, twoMinute: undefined };
    expect(isTwoMinuteOn(behavior(), [plain])).toBe(true);
    expect(isTwoMinuteOn(behavior({ categoryId: undefined }), [])).toBe(true);
    expect(isTwoMinuteOn(behavior({ twoMinute: false }), [plain])).toBe(false);
    expect(isTwoMinuteOn(behavior(), [{ ...category, twoMinute: false }])).toBe(false);
    expect(isTwoMinuteOn(behavior({ twoMinute: true }), [{ ...category, twoMinute: false }])).toBe(true);
  });

  it('stays off for undesirable behaviors until switched on', () => {
    expect(isTwoMinuteOn(behavior({ type: 'undesirable' }), [category])).toBe(false);
    expect(isTwoMinuteOn(behavior({ type: 'undesirable', twoMinute: true }), [category])).toBe(true);
  });

  it('counts in the picked field, else reps, else the first number field', () => {
    expect(getSprintCountField(behavior(), [category])?.key).toBe('reps');
    expect(getSprintCountField(behavior(), [{ ...category, twoMinute: { countField: 'weight' } }])?.key).toBe('weight');
    const noReps = { ...category, metadataFields: category.metadataFields?.slice(0, 1) };
    expect(getSprintCountField(behavior(), [noReps])?.key).toBe('weight');
    expect(getSprintCountField(behavior({ categoryId: undefined }), [category])).toBeUndefined();
  });

  it('saves the typed score with the defaults', () => {
    const metadata = buildSprintLogMetadata(behavior({ defaultMetadata: { weight: 5 } }), [category], '33');
    expect(metadata).toEqual({ weight: 5, reps: 33 });
  });
});

describe('2-minute scores', () => {
  const log = (id: string, timestamp: number, reps: number, sprintSec?: number) => ({
    id,
    timestamp,
    metadata: { reps },
    ...(sprintSec ? { sprintSec } : {}),
  });

  it('only full 2-minute logs count for best and last', () => {
    const logs = [log('a', 1, 32, 120), log('b', 2, 24, 120), log('c', 3, 90)];
    expect(getSprintScores(logs, 'reps')).toEqual({ best: 32, last: 24 });
    expect(getInitialSprintCount(logs, 'reps', 24)).toBe('24');
    expect(getInitialSprintCount([log('c', 3, 12)], 'reps', undefined)).toBe('12');
    expect(getInitialSprintCount([], 'reps', undefined)).toBe('0');
  });

  it('steps without going below zero', () => {
    expect(stepSprintCount('0', -1)).toBe('0');
    expect(stepSprintCount('', 1)).toBe('1');
    expect(formatSprintClock(120)).toBe('2:00');
  });
});

describe('a timer that ends by itself', () => {
  beforeEach(() => useTimerStore.getState().reset());

  it('starts after the get-ready count and stops at exactly 2 minutes', () => {
    useTimerStore.getState().startSprint('push', 1_000);
    expect(useTimerStore.getState().startTimestamp).toBe(4_000);
    expect(getPendingSprints(useTimerStore.getState()).get('push')).toBe(124_000);
    useTimerStore.getState().endSprints(100_000);
    expect(useTimerStore.getState().stopTimestamp).toBeUndefined();
    useTimerStore.getState().endSprints(500_000);
    expect(useTimerStore.getState().stopTimestamp).toBe(124_000);
    expect(getPendingSprints(useTimerStore.getState()).size).toBe(0);
  });

  it('ends a parked one too, and a normal timer never', () => {
    useTimerStore.getState().startSprint('push', 0);
    useTimerStore.getState().start('read', 10_000);
    expect(useTimerStore.getState().limitSec).toBeUndefined();
    useTimerStore.getState().endSprints(1_000_000);
    expect(useTimerStore.getState().stopTimestamp).toBeUndefined();
    expect(useTimerStore.getState().parked[0].stopTimestamp).toBe(123_000);
  });
});
