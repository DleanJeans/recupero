import type { BehaviorEntry, LogEntry, MetadataField } from '../src/types/behavior';
import {
  formatLogValuesShort,
  getPlaceLogStats,
  resolveSortPlaceId,
  sortBehaviorsByPlace,
} from '../src/utils/place-sort-utils';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2026, 11, 6, 12).getTime();

const log = (daysAgo: number, cues?: string[], metadata?: Record<string, number>): LogEntry =>
  ({ id: `${daysAgo}`, timestamp: NOW - daysAgo * DAY, cues, metadata }) as LogEntry;

const behavior = (id: string, logs: LogEntry[]): BehaviorEntry =>
  ({ id, name: id, type: 'desirable', lastTimestamp: null, metadata: {}, logs, cooldownMinutes: 0 }) as BehaviorEntry;

describe('place-sort-utils', () => {
  it('counts only logs tagged with the place inside the 90-day window', () => {
    const b = behavior('pushups', [
      log(1, ['place:cafe']),
      log(3, ['place:cafe', 'mood:happy']),
      log(2, ['place:home']),
      log(120, ['place:cafe']),
    ]);
    const stats = getPlaceLogStats(b, 'place:cafe', NOW);
    expect(stats.count).toBe(2);
    expect(stats.lastLog?.id).toBe('1');
  });

  it('sorts by count, then most recent, and drops behaviours never logged there', () => {
    const a = behavior('a', [log(5, ['place:cafe'])]);
    const b = behavior('b', [log(9, ['place:cafe']), log(8, ['place:cafe'])]);
    const c = behavior('c', [log(1, ['place:cafe'])]);
    const d = behavior('d', [log(1, ['place:home'])]);
    const result = sortBehaviorsByPlace([a, b, c, d], 'cafe', NOW);
    expect(result.behaviors.map(x => x.id)).toEqual(['b', 'c', 'a']);
    expect(result.stats.get('b')?.count).toBe(2);
  });

  it('formats the last values with units, big value first', () => {
    const fields = [
      { key: 'kcal', label: 'Calories', unit: 'kcal' },
      { key: 'reps', label: 'Reps', listDisplay: 'big' },
      { key: 'note', label: 'Hidden', unit: 'x', listDisplay: 'hidden' },
    ] as MetadataField[];
    expect(formatLogValuesShort(fields, log(1, [], { reps: 20, kcal: 350, note: 4 }))).toBe('20 reps · 350 kcal');
    expect(formatLogValuesShort(fields, log(1, [], {}))).toBeUndefined();
    expect(formatLogValuesShort(fields, undefined)).toBeUndefined();
  });

  it('uses the picked place while it exists, else the detected one', () => {
    expect(resolveSortPlaceId('auto', 'cafe', ['cafe'])).toBe('cafe');
    expect(resolveSortPlaceId('home', 'cafe', ['cafe', 'home'])).toBe('home');
    expect(resolveSortPlaceId('gone', 'cafe', ['cafe'])).toBe('cafe');
    expect(resolveSortPlaceId('auto', null, ['cafe'])).toBeNull();
  });
});
