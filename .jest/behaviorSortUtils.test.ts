import type { BehaviorEntry, LogEntry } from '../src/types/behavior';
import {
  getBehaviorSortTitle,
  getDaysUntilDecay,
  getOverrideXp,
  isDefaultBehaviorSort,
  sortBehaviorsBy,
  withDecayOverride,
} from '../src/utils/behavior-sort-utils';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2026, 11, 6, 12).getTime();

const log = (daysAgo: number): LogEntry => ({ timestamp: NOW - daysAgo * DAY }) as LogEntry;

const behavior = (id: string, logDaysAgo: number[], extra: Partial<BehaviorEntry> = {}): BehaviorEntry => ({
  id,
  name: id,
  type: 'desirable',
  lastTimestamp: logDaysAgo.length ? NOW - Math.min(...logDaysAgo) * DAY : null,
  metadata: {},
  logs: logDaysAgo.map(log).sort((a, b) => a.timestamp - b.timestamp),
  cooldownMinutes: 0,
  ...extra,
});

describe('behavior-sort-utils', () => {
  it('leaves the behaviour alone on Default and forces 1-per-period decay otherwise', () => {
    const b = behavior('a', [1]);
    expect(withDecayOverride(b, 'default')).toBe(b);
    expect(withDecayOverride(b, 'weekly')).toMatchObject({ xpEnabled: true, xpDecay: { every: 1, unit: 'weeks' } });
    expect(b.xpDecay).toBeUndefined();
  });

  it('Default uses the behaviour own decay (none when off)', () => {
    const b = behavior('a', [40, 30, 20]);
    const { xp, lostXp } = getOverrideXp(b, 'default', NOW);
    expect(lostXp).toBe(0);
    expect(xp).toBeGreaterThan(0);
  });

  it('Daily decays a behaviour left unlogged for days, even with its own decay off', () => {
    const stale = behavior('stale', [10, 9, 8]);
    const daily = getOverrideXp(stale, 'daily', NOW);
    const monthly = getOverrideXp(stale, 'monthly', NOW);
    expect(daily.lostXp).toBeGreaterThan(0);
    expect(daily.lostXp).toBeGreaterThanOrEqual(monthly.lostXp);
  });

  it('sorts by XP after the chosen decay', () => {
    const fresh = behavior('fresh', [1, 0]);
    const stale = behavior('stale', [30, 29, 28, 27, 26]);
    expect(sortBehaviorsBy([fresh, stale], 'mostXp', 'default', NOW).map(b => b.id)).toEqual(['stale', 'fresh']);
    expect(sortBehaviorsBy([stale, fresh], 'mostXp', 'daily', NOW).map(b => b.id)).toEqual(['fresh', 'stale']);
    expect(sortBehaviorsBy([fresh, stale], 'leastXp', 'daily', NOW).map(b => b.id)).toEqual(['stale', 'fresh']);
    expect(sortBehaviorsBy([fresh, stale], 'mostDecay', 'daily', NOW).map(b => b.id)).toEqual(['stale', 'fresh']);
  });

  it('sorts by name and does not mutate the input', () => {
    const list = [behavior('b', []), behavior('a', [])];
    expect(sortBehaviorsBy(list, 'name', 'default', NOW).map(b => b.id)).toEqual(['a', 'b']);
    expect(list.map(b => b.id)).toEqual(['b', 'a']);
  });

  it('labels the sorted list', () => {
    expect(getBehaviorSortTitle('mostXp', 'weekly')).toBe('Most XP · Weekly decay');
    expect(getBehaviorSortTitle('name', 'default')).toBe('Name');
    expect(isDefaultBehaviorSort('recent', 'default')).toBe(true);
    expect(isDefaultBehaviorSort('recent', 'daily')).toBe(false);
  });
});

describe('Decays soonest sort', () => {
  it('puts the behaviour closest to its next decay first and ones that cannot decay last', () => {
    const soon = behavior('soon', [3, 1.9], { xpEnabled: true, xpDecay: { every: 1, unit: 'days' } });
    const later = behavior('later', [3, 1.2], { xpEnabled: true, xpDecay: { every: 1, unit: 'days' } });
    const none = behavior('none', [1]);
    expect(sortBehaviorsBy([none, later, soon], 'decaySoon', 'default', NOW).map(b => b.id)).toEqual([
      'soon',
      'later',
      'none',
    ]);
  });

  it('uses the Decay filter for behaviours without their own decay', () => {
    const a = behavior('a', [5, 0.9]);
    const b = behavior('b', [5, 0.2]);
    expect(getDaysUntilDecay(a, 'default', NOW)).toBe(Number.MAX_SAFE_INTEGER);
    expect(sortBehaviorsBy([b, a], 'decaySoon', 'daily', NOW).map(x => x.id)).toEqual(['a', 'b']);
  });
});
