import type { BehaviorEntry, BehaviorType } from '../types/behavior';
import type { CravingLog, CravingOutcome, UrgeLevel } from '../types/craving';

/** Cravings usually peak and fade within 10 to 15 minutes, so the stopwatch ring fills over 10 minutes. */
export const DEFAULT_RIDE_MS = 10 * 60_000;

const WEEK_MS = 7 * 24 * 60 * 60_000;

export const URGE_LEVELS: Array<{ level: UrgeLevel; label?: string }> = [
  { level: 1, label: 'faint' },
  { level: 2 },
  { level: 3, label: 'steady' },
  { level: 4 },
  { level: 5, label: 'intense' },
];

const CRAVING_OUTCOME_LABELS: Record<CravingOutcome, string> = {
  resisted: 'Rode it out',
  redirected: 'Redirected',
  gaveIn: 'Gave in',
};

/** Doing what you craved is "giving in" only for undesirable behaviours; otherwise you just did it. */
export function getCravingOutcomeLabel(outcome: CravingOutcome, behaviorType: BehaviorType): string {
  if (behaviorType !== 'undesirable' && outcome === 'gaveIn') return 'Did it';
  if (behaviorType !== 'undesirable' && outcome === 'resisted') return 'Let it pass';
  return CRAVING_OUTCOME_LABELS[outcome];
}

/** Whether a craving ended badly: giving in to an undesirable behaviour. */
export function isCravingLost(outcome: CravingOutcome | undefined, behaviorType: BehaviorType): boolean {
  return outcome === 'gaveIn' && behaviorType === 'undesirable';
}

/** The most recent craving that hasn't ended yet, if any. */
export function getActiveCraving(cravings: CravingLog[]): CravingLog | undefined {
  return cravings.reduce<CravingLog | undefined>(
    (latest, craving) =>
      craving.outcome == null && (!latest || craving.startedAt > latest.startedAt) ? craving : latest,
    undefined,
  );
}

/** How long the craving has been ridden so far, or how long it lasted once it ended. */
export function getRideElapsedMs(craving: CravingLog, now = Date.now()): number {
  return Math.max(0, (craving.endedAt ?? now) - craving.startedAt);
}

/** Whether the stopwatch has passed the point where cravings usually fade (the ring is full). */
export function isPastRidePeak(craving: CravingLog, now = Date.now()): boolean {
  return getRideElapsedMs(craving, now) >= craving.rideMs;
}

/** Why a craving's edited start/end can't be saved, or undefined when they can. Omit `end` for a craving still running. */
export function getCravingTimeError(start: number, end: number | undefined, now: number): string | undefined {
  if (start > now) return 'Start can’t be in the future.';
  if (end == null) return undefined;
  if (end < start) return 'End must be after start.';
  if (end > now) return 'End can’t be in the future.';
  return undefined;
}

export interface CravingOutcomeChoice {
  outcome: CravingOutcome;
  label: string;
}

/** Outcomes a past craving can be switched between, in the craved behaviour's own words. Redirected only if it was. */
export function getCravingOutcomeChoices(craving: CravingLog, behaviorType: BehaviorType): CravingOutcomeChoice[] {
  const outcomes: CravingOutcome[] = craving.redirectBehaviorId
    ? ['resisted', 'redirected', 'gaveIn']
    : ['resisted', 'gaveIn'];
  return outcomes.map(outcome => ({ outcome, label: getCravingOutcomeLabel(outcome, behaviorType) }));
}

/** Switching a craving to "gave in" / "did it" offers to log the behaviour, since the original tap never did. */
export function shouldOfferLogOnOutcomeChange(from: CravingOutcome | undefined, to: CravingOutcome): boolean {
  return to === 'gaveIn' && from !== 'gaveIn';
}

/** Start of the first log at or after `from`, if any: where a craving for this behaviour ended by doing it. */
export function getFirstLogAtOrAfter(logs: Array<{ timestamp: number }>, from: number): number | undefined {
  let first: number | undefined;
  for (const log of logs) {
    if (log.timestamp >= from && (first == null || log.timestamp < first)) first = log.timestamp;
  }
  return first;
}

/**
 * Cravings still being ridden out whose behaviour has been logged since they started (e.g. an auto-logged
 * game): they end there as "gave in" / "did it", so the stopwatch doesn't keep counting for days.
 */
export function getCravingAutoEnds(
  cravings: CravingLog[],
  behaviors: BehaviorEntry[],
): Array<{ id: string; endedAt: number }> {
  const byId = new Map(behaviors.map(behavior => [behavior.id, behavior]));
  const ends: Array<{ id: string; endedAt: number }> = [];
  for (const craving of cravings) {
    if (craving.outcome != null) continue;
    const behavior = byId.get(craving.behaviorId);
    const endedAt = behavior ? getFirstLogAtOrAfter(behavior.logs, craving.startedAt) : undefined;
    if (endedAt != null) ends.push({ id: craving.id, endedAt });
  }
  return ends;
}

/** Longest craving for this behaviour that ended without giving in, leaving out `excludeId`. */
export function getLongestRideMs(cravings: CravingLog[], behaviorId: string, excludeId?: string): number | undefined {
  let longest: number | undefined;
  for (const craving of cravings) {
    if (craving.behaviorId !== behaviorId || craving.id === excludeId) continue;
    if (craving.outcome == null || craving.outcome === 'gaveIn' || craving.endedAt == null) continue;
    const ms = getRideElapsedMs(craving);
    if (longest == null || ms > longest) longest = ms;
  }
  return longest;
}

export function getLatestUrge(craving: CravingLog): UrgeLevel | undefined {
  return craving.ratings[craving.ratings.length - 1]?.level;
}

export function getPeakUrge(craving: CravingLog): UrgeLevel | undefined {
  if (craving.ratings.length === 0) return undefined;
  return Math.max(...craving.ratings.map(rating => rating.level)) as UrgeLevel;
}

export interface CravingAlternative {
  behavior: BehaviorEntry;
  /** Times a craving for this behaviour was redirected to the alternative. */
  redirectCount: number;
  /** Whether the user added it to the craved behaviour's "Instead, try…" list. */
  isPicked: boolean;
}

/**
 * Alternatives to suggest while riding out a craving: the ones picked on the behaviour form,
 * plus any behaviour a past craving for it was redirected to. Most-used first, then picked order.
 */
export function getCravingAlternatives(
  behaviorId: string,
  behaviors: BehaviorEntry[],
  cravings: CravingLog[],
  alternatives: Record<string, string[]>,
): CravingAlternative[] {
  const picked = alternatives[behaviorId] ?? [];
  const redirectCounts = new Map<string, number>();
  for (const craving of cravings) {
    if (craving.behaviorId !== behaviorId || craving.outcome !== 'redirected' || !craving.redirectBehaviorId) continue;
    redirectCounts.set(craving.redirectBehaviorId, (redirectCounts.get(craving.redirectBehaviorId) ?? 0) + 1);
  }
  const ids = [...new Set([...picked, ...redirectCounts.keys()])].filter(id => id !== behaviorId);
  const behaviorById = new Map(behaviors.map(behavior => [behavior.id, behavior]));
  return ids
    .map(id => {
      const behavior = behaviorById.get(id);
      if (!behavior) return undefined;
      return { behavior, redirectCount: redirectCounts.get(id) ?? 0, isPicked: picked.includes(id) };
    })
    .filter((alternative): alternative is CravingAlternative => alternative != null)
    .sort((a, b) => {
      if (b.redirectCount !== a.redirectCount) return b.redirectCount - a.redirectCount;
      if (a.isPicked !== b.isPicked) return a.isPicked ? -1 : 1;
      return picked.indexOf(a.behavior.id) - picked.indexOf(b.behavior.id);
    });
}

/** Behaviours that could replace a craving, matching the query. Undesirable ones last, otherwise most recent first. */
export function searchAlternativeBehaviors(
  query: string,
  behaviors: BehaviorEntry[],
  excludeIds: string[],
  hidePrivate = false,
): BehaviorEntry[] {
  const q = query.trim().toLowerCase();
  return behaviors
    .filter(behavior => !excludeIds.includes(behavior.id))
    .filter(behavior => !hidePrivate || !behavior.private)
    .filter(behavior => !q || behavior.name.toLowerCase().includes(q))
    .sort((a, b) => {
      const undesirableDiff = Number(a.type === 'undesirable') - Number(b.type === 'undesirable');
      return undesirableDiff || (b.lastTimestamp ?? 0) - (a.lastTimestamp ?? 0);
    });
}

/**
 * Behaviours listed on the Cravings tab: anything craved before plus every undesirable behaviour.
 * Any other behaviour can be craved too; the tab's search finds it.
 * Most recently craved first, then most recently done.
 */
export function getCravableBehaviors(
  behaviors: BehaviorEntry[],
  cravings: CravingLog[],
  hidePrivate = false,
): BehaviorEntry[] {
  const lastCravedAt = new Map<string, number>();
  for (const craving of cravings) {
    lastCravedAt.set(craving.behaviorId, Math.max(lastCravedAt.get(craving.behaviorId) ?? 0, craving.startedAt));
  }
  return behaviors
    .filter(behavior => behavior.type === 'undesirable' || lastCravedAt.has(behavior.id))
    .filter(behavior => !hidePrivate || !behavior.private)
    .sort((a, b) => {
      const cravedDiff = (lastCravedAt.get(b.id) ?? 0) - (lastCravedAt.get(a.id) ?? 0);
      return cravedDiff || (b.lastTimestamp ?? 0) - (a.lastTimestamp ?? 0);
    });
}

export interface CravingWeekStats {
  /** Resisted or redirected. */
  beaten: number;
  /** Did an undesirable behaviour that was craved. */
  gaveIn: number;
  /** Did a neutral or desirable behaviour that was craved. */
  didIt: number;
}

/** Ended cravings from the last 7 days, optionally for one behaviour. */
export function getCravingWeekStats(
  cravings: CravingLog[],
  behaviors: BehaviorEntry[],
  now = Date.now(),
  behaviorId?: string,
): CravingWeekStats {
  const typeById = new Map(behaviors.map(behavior => [behavior.id, behavior.type]));
  const stats: CravingWeekStats = { beaten: 0, gaveIn: 0, didIt: 0 };
  for (const craving of cravings) {
    if (behaviorId && craving.behaviorId !== behaviorId) continue;
    if (craving.outcome == null || craving.startedAt < now - WEEK_MS) continue;
    if (craving.outcome !== 'gaveIn') stats.beaten += 1;
    else if (typeById.get(craving.behaviorId) === 'undesirable') stats.gaveIn += 1;
    else stats.didIt += 1;
  }
  return stats;
}

/** Ended cravings, newest first. */
export function getRecentCravings(cravings: CravingLog[], limit = 10): CravingLog[] {
  return cravings
    .filter(craving => craving.outcome != null)
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, limit);
}
