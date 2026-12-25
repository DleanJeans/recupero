import type { TimerSession } from '../store/timer-store';
import type { BehaviorEntry } from '../types/behavior';
import { iconText } from './icon-utils';
import { canCelebrateLevelUp } from './level-up-utils';
import { getRank, getRankColor } from './rank-utils';
import { cumulativeXpForLevel, getEffectiveXp, getFlatLogXp, getLogXp, getRankLevel, MAX_RANK_LEVEL } from './xp-utils';

export const RANK_UP_NOTIFICATION_KIND = 'rank-up';
/** Links the live notification opens the app with; no screen matches them, useTimerNotification does. */
export const NOTIFICATION_LINK_HOST = 'notif';

const MS_PER_MINUTE = 60_000;
/** XP is worked out this far ahead, one point per step, so the notification needs no JS while the app is closed. */
const HORIZON_MS = 24 * 60 * MS_PER_MINUTE;
const STEP_MS = 10 * MS_PER_MINUTE;

/** One rank of the level bar. Its size is up to the next rank's `from`. */
export interface TimerLiveLevel {
  rank: string;
  color: string;
  from: number;
}

/** Everything the live timer notification needs (Plan in TimerNotificationService.kt). */
export interface TimerLivePlan {
  behaviorId: string;
  name: string;
  /** Emoji. Left out for picture icons. */
  icon?: string;
  startedAt: number;
  /** Total XP at each time, in between it grows evenly. Left out when the behavior has no level bar. */
  points?: [number, number][];
  levels?: TimerLiveLevel[];
  showBar: boolean;
  notifyRankUp: boolean;
  /** e.g. "exp+recupero-preview://notif/". */
  linkBase: string;
}

export function getTimerLiveLevels(): TimerLiveLevel[] {
  return Array.from({ length: MAX_RANK_LEVEL + 1 }, (_, level) => ({
    rank: getRank(level),
    color: getRankColor(level),
    from: cumulativeXpForLevel(level),
  }));
}

/** Total XP while the timer runs: XP from saved logs plus what the session would earn, wake-up bonus included. */
export function getTimerXpPoints(
  behavior: BehaviorEntry,
  startedAt: number,
  now: number,
  dayCutoffHour: number,
): [number, number][] {
  const base = getEffectiveXp(behavior, now, dayCutoffHour);
  const points: [number, number][] = [[startedAt, Math.round(base * 10) / 10]];
  // Flat XP is earned on saving, not by the minute.
  if (getFlatLogXp(behavior) != null) return points;
  let best = base;
  for (let ts = startedAt + STEP_MS; ts <= startedAt + HORIZON_MS; ts += STEP_MS) {
    // The averaged bonus moves in steps; never let the bar go back.
    best = Math.max(best, base + getLogXp({ id: '', timestamp: startedAt, endTimestamp: ts }, behavior));
    points.push([ts, Math.round(best * 10) / 10]);
  }
  return points;
}

/** The timer the notification shows: the one on the Timer screen if it runs, else the last parked one that does. */
export function getLiveTimer(
  state: Partial<Pick<TimerSession, 'lockedBehaviorId' | 'startTimestamp' | 'stopTimestamp'>> & {
    parked: Pick<TimerSession, 'lockedBehaviorId' | 'startTimestamp' | 'stopTimestamp'>[];
  },
): { behaviorId: string; startedAt: number } | undefined {
  for (const { lockedBehaviorId, startTimestamp, stopTimestamp } of [state, ...[...state.parked].reverse()]) {
    if (lockedBehaviorId != null && startTimestamp != null && stopTimestamp == null)
      return { behaviorId: lockedBehaviorId, startedAt: startTimestamp };
  }
  return undefined;
}

export function buildTimerLivePlan(
  behavior: BehaviorEntry,
  startedAt: number,
  { now, dayCutoffHour, linkBase }: { now: number; dayCutoffHour: number; linkBase: string },
): TimerLivePlan {
  const base = {
    behaviorId: behavior.id,
    name: behavior.name,
    icon: iconText(behavior.icon) || undefined,
    startedAt,
    linkBase,
  };
  if (!behavior.xpEnabled) return { ...base, showBar: false, notifyRankUp: false };
  return {
    ...base,
    points: getTimerXpPoints(behavior, startedAt, now, dayCutoffHour),
    levels: getTimerLiveLevels(),
    showBar: !behavior.timerLevelBarOff,
    notifyRankUp: canCelebrateLevelUp(behavior) && !behavior.rankUpNotifyOff,
  };
}

export interface TimerRankUp {
  at: number;
  level: number;
  /** XP when the timer started, and on reaching the rank. */
  fromXp: number;
  toXp: number;
}

/** When the running timer reaches each next rank, after `now`. */
export function getTimerRankUps(plan: TimerLivePlan, now: number): TimerRankUp[] {
  const points = plan.points ?? [];
  if (!plan.notifyRankUp || points.length === 0) return [];
  const fromXp = points[0][1];
  const out: TimerRankUp[] = [];
  for (let i = 1; i < points.length; i++) {
    const [t0, x0] = points[i - 1];
    const [t1, x1] = points[i];
    for (let level = getRankLevel(x0) + 1; level <= getRankLevel(x1); level++) {
      const toXp = cumulativeXpForLevel(level);
      const at = Math.ceil(t0 + ((toXp - x0) / (x1 - x0)) * (t1 - t0));
      if (at > now) out.push({ at, level, fromXp, toXp });
    }
  }
  return out;
}

export function getRankUpTitle(name: string, level: number): string {
  return `Rank up! ${name} is now ${getRank(level)}`;
}

export function getRankUpBody(fromXp: number, toXp: number, session: boolean): string {
  return `+${Math.max(0, Math.round(toXp - fromXp)).toLocaleString('en-US')} XP${session ? ' this session' : ''}`;
}

export type NotificationLink =
  | { kind: 'timer' }
  | { kind: 'rank-up'; behaviorId: string; fromXp: number; toXp: number };

/** Reads a link from the live notification; anything else is null. */
export function parseNotificationLink(url: string | null | undefined): NotificationLink | null {
  const match = url?.match(/^[a-z][a-z0-9+.-]*:\/\/notif\/([a-z-]+)(?:\?(.*))?$/i);
  if (!match) return null;
  if (match[1] === 'timer') return { kind: 'timer' };
  if (match[1] !== RANK_UP_NOTIFICATION_KIND) return null;
  const params = new URLSearchParams(match[2] ?? '');
  const behaviorId = params.get('behaviorId');
  const fromXp = Number(params.get('from') ?? Number.NaN);
  const toXp = Number(params.get('to') ?? Number.NaN);
  if (!behaviorId || !Number.isFinite(fromXp) || !Number.isFinite(toXp)) return null;
  return { kind: 'rank-up', behaviorId, fromXp, toXp };
}
