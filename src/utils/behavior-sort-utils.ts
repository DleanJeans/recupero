import type { BehaviorEntry, LogEntry, XpDecayUnit } from '../types/behavior';
import { getWakeIndexVersion } from './wake-bonus-utils';
import { getBehaviorXp, getEffectiveXp, getTimeUntilNextDecay, operationalDayIndex } from './xp-utils';

/** Routines > Behaviors list order. 'recent' keeps the Today / Yesterday / … sections. */
/** 'mostHere' ranks by logs tagged with a saved place (see place-sort-utils). */
export type BehaviorSort = 'recent' | 'mostHere' | 'mostXp' | 'leastXp' | 'decaySoon' | 'mostDecay' | 'name';
/** Decay used to work out XP for sorting. 'default' = each behaviour's own decay setting. */
export type DecayOverride = 'default' | 'daily' | 'weekly' | 'monthly';

export const BEHAVIOR_SORTS: ReadonlyArray<{ id: BehaviorSort; label: string }> = [
  { id: 'recent', label: 'Recent' },
  { id: 'mostHere', label: 'Most logged here' },
  { id: 'mostXp', label: 'Most XP' },
  { id: 'leastXp', label: 'Least XP' },
  { id: 'decaySoon', label: 'Decays soonest' },
  { id: 'mostDecay', label: 'Most lost to decay' },
  { id: 'name', label: 'Name' },
];

export const DECAY_OVERRIDES: ReadonlyArray<{ id: DecayOverride; label: string }> = [
  { id: 'default', label: 'Default' },
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
];

const OVERRIDE_UNITS: Record<Exclude<DecayOverride, 'default'>, XpDecayUnit> = {
  daily: 'days',
  weekly: 'weeks',
  monthly: 'months',
};

export function isDecayOverridden(override: DecayOverride): boolean {
  return override !== 'default';
}

export function isDefaultBehaviorSort(sort: BehaviorSort, override: DecayOverride): boolean {
  return sort === 'recent' && override === 'default';
}

/** The behaviour as the Decay filter sees it: Daily / Weekly / Monthly turn XP on and set decay to
 *  "1 log per day / week / month" for every behaviour. Never saved. */
export function withDecayOverride(behavior: BehaviorEntry, override: DecayOverride): BehaviorEntry {
  if (override === 'default') return behavior;
  return { ...behavior, xpEnabled: true, xpDecay: { every: 1, unit: OVERRIDE_UNITS[override] } };
}

/** XP after the chosen decay, and the XP that decay took away. */
export function getOverrideXp(
  behavior: BehaviorEntry,
  override: DecayOverride,
  now: number,
  dayCutoffHour = 0,
): { xp: number; lostXp: number } {
  if (behavior.groupMembers) {
    return behavior.groupMembers.reduce(
      (total, member) => {
        const value = getOverrideXp(member, override, now, dayCutoffHour);
        return { xp: total.xp + value.xp, lostXp: total.lostXp + value.lostXp };
      },
      { xp: 0, lostXp: 0 },
    );
  }
  const target = withDecayOverride(behavior, override);
  if (override === 'default') {
    const xp = getEffectiveXp(target, now, dayCutoffHour);
    return { xp, lostXp: Math.max(0, getBehaviorXp(target) - xp) };
  }
  // Day/week/month decay only changes when the day (or the Sleep logs and wake-up bonus) does.
  const key = `${override}|${dayCutoffHour}|${operationalDayIndex(now, dayCutoffHour)}|${getWakeIndexVersion()}`;
  let byKey = overrideXpCache.get(behavior.logs);
  const cached = byKey?.get(key);
  if (cached) return cached;
  const xp = getEffectiveXp(target, now, dayCutoffHour);
  const result = { xp, lostXp: Math.max(0, getBehaviorXp(target) - xp) };
  if (!byKey) {
    byKey = new Map();
    overrideXpCache.set(behavior.logs, byKey);
  }
  byKey.set(key, result);
  return result;
}

const overrideXpCache = new WeakMap<LogEntry[], Map<string, { xp: number; lostXp: number }>>();

/** Sorts a copy of `behaviors` (Decays soonest also drops ones that cannot decay). Ties go to the most recently logged, then by name. */
export function sortBehaviorsBy(
  behaviors: BehaviorEntry[],
  sort: Exclude<BehaviorSort, 'recent' | 'mostHere'>,
  override: DecayOverride,
  now: number,
  dayCutoffHour = 0,
): BehaviorEntry[] {
  const byName = (a: BehaviorEntry, b: BehaviorEntry) => a.name.localeCompare(b.name);
  if (sort === 'name') return [...behaviors].sort(byName);

  if (sort === 'decaySoon') {
    // Only behaviours that can lose XP: ones with no decay (or XP off) or no XP left are hidden.
    const left = new Map(behaviors.map(b => [b.id, getDaysUntilDecay(b, override, now, dayCutoffHour)]));
    return behaviors
      .filter(b => left.get(b.id)! < NEVER_DECAYS)
      .sort(
        (a, b) =>
          left.get(a.id)! - left.get(b.id)! ||
          (b.lastTimestamp ?? -Infinity) - (a.lastTimestamp ?? -Infinity) ||
          byName(a, b),
      );
  }

  const values = new Map(behaviors.map(b => [b.id, getOverrideXp(b, override, now, dayCutoffHour)]));
  const score = (b: BehaviorEntry) => {
    const v = values.get(b.id)!;
    if (sort === 'mostXp') return -v.xp;
    if (sort === 'leastXp') return v.xp;
    return -v.lostXp;
  };
  return [...behaviors].sort(
    (a, b) => score(a) - score(b) || (b.lastTimestamp ?? -Infinity) - (a.lastTimestamp ?? -Infinity) || byName(a, b),
  );
}

/** No decay set, XP off, or no XP left to lose: hidden from the Decays soonest sort. */
const NEVER_DECAYS = Number.MAX_SAFE_INTEGER;

/** Days until the behaviour's next XP decay under the chosen Decay filter; NEVER_DECAYS when nothing can be lost. */
export function getDaysUntilDecay(
  behavior: BehaviorEntry,
  override: DecayOverride,
  now: number,
  dayCutoffHour = 0,
): number {
  if (behavior.logs.length === 0) return NEVER_DECAYS;
  const next = getTimeUntilNextDecay(withDecayOverride(behavior, override), now, dayCutoffHour);
  if (!next) return NEVER_DECAYS;
  if (getOverrideXp(behavior, override, now, dayCutoffHour).xp <= 0) return NEVER_DECAYS;
  return next.daysLeft;
}

/** Whose decay countdown a card shows: a group card uses the member that loses XP soonest. */
export function getDecayBarBehavior(behavior: BehaviorEntry, now: number, dayCutoffHour = 0): BehaviorEntry {
  if (!behavior.groupMembers) return behavior;
  let soonest = behavior;
  let soonestDays = NEVER_DECAYS;
  for (const member of behavior.groupMembers) {
    if (!member.xpEnabled || !member.xpDecay) continue;
    const days = getDaysUntilDecay(member, 'default', now, dayCutoffHour);
    if (days < soonestDays) {
      soonest = member;
      soonestDays = days;
    }
  }
  return soonest;
}

/** Header over the sorted list, e.g. "Most XP · Weekly decay". */
export function getBehaviorSortTitle(sort: BehaviorSort, override: DecayOverride, placeName?: string): string {
  const sortLabel =
    sort === 'mostHere'
      ? `Most logged · ${placeName ?? 'here'}`
      : (BEHAVIOR_SORTS.find(s => s.id === sort)?.label ?? '');
  if (override === 'default') return sortLabel;
  const decayLabel = DECAY_OVERRIDES.find(d => d.id === override)?.label ?? '';
  return `${sortLabel} · ${decayLabel} decay`;
}

/** One line under the Decay switch explaining the choice. */
export function getDecayOverrideHint(override: DecayOverride): string {
  if (override === 'default') return "Uses each behavior's own decay setting.";
  const period = override === 'daily' ? 'day' : override === 'weekly' ? 'week' : 'month';
  return `Lose a day of logs for each ${period} a behavior went unlogged. Doesn't change its settings.`;
}
