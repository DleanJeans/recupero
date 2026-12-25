import type { TimerSession } from '../store/timer-store';
import type { BehaviorEntry, LogEntry } from '../types/behavior';
import { addDaysToDateString, getDayStartTimestamp, toDateString } from './date-utils';
import { getLogDurationMs, hasTimedLogRange } from './log-utils';
import { getDefaultSubId } from './sub-behavior-utils';
import { getColumns } from './wide-layout-utils';
import { cumulativeXpForLevel, getRankLevel, MAX_RANK_LEVEL, xpRequiredForLevel } from './xp-utils';

/** Pausing sooner than this after starting (e.g. a double tap) saves no log. */
export const MIN_TIMER_SEGMENT_MS = 5_000;

export function shouldLogTimerSegment(startTimestamp: number, endTimestamp: number): boolean {
  return endTimestamp - startTimestamp >= MIN_TIMER_SEGMENT_MS;
}

/** Behaviors whose timer is counting (not stopped or paused), on the Timer screen or parked. */
export function getRunningTimerIds(
  state: Partial<Pick<TimerSession, 'lockedBehaviorId' | 'startTimestamp' | 'stopTimestamp'>> & {
    parked: Pick<TimerSession, 'lockedBehaviorId' | 'startTimestamp' | 'stopTimestamp'>[];
  },
): Set<string> {
  const ids = new Set<string>();
  for (const { lockedBehaviorId, startTimestamp, stopTimestamp } of [state, ...state.parked]) {
    if (lockedBehaviorId != null && startTimestamp != null && stopTimestamp == null) ids.add(lockedBehaviorId);
  }
  return ids;
}

export interface TimerLevelProgress {
  level: number;
  /** Share of the current level earned before this session segment (0–1). */
  before: number;
  /** Share of the current level earned including this segment (0–1). */
  now: number;
  xpInLevel: number;
  xpForLevel: number;
  /** Timer minutes (1 XP each) left to reach the next level. */
  minutesToNext: number;
}

/**
 * Level ring numbers for a running timer: `baseXp` is the behaviour's XP before this segment, `sessionXp` what the
 * segment has earned so far. Once the segment crosses a level, the ring starts again from empty for the new level.
 */
export function getTimerLevelProgress(baseXp: number, sessionXp: number): TimerLevelProgress {
  const totalXp = Math.max(0, baseXp) + Math.max(0, sessionXp);
  const level = getRankLevel(totalXp);
  const levelStart = cumulativeXpForLevel(level);
  const xpForLevel = xpRequiredForLevel(level);
  const top = level >= MAX_RANK_LEVEL;
  const xpInLevel = top ? xpForLevel : totalXp - levelStart;
  const before = top ? 1 : Math.max(0, Math.min(1, (baseXp - levelStart) / xpForLevel));
  const now = Math.max(0, Math.min(1, xpInLevel / xpForLevel));
  return { level, before, now, xpInLevel, xpForLevel, minutesToNext: Math.max(0, Math.ceil(xpForLevel - xpInLevel)) };
}

/** "35m", "2h 05m". */
export function formatLevelEta(minutes: number): string {
  const whole = Math.max(0, Math.ceil(minutes));
  if (whole < 60) return `${whole}m`;
  const hours = Math.floor(whole / 60);
  return `${hours}h ${String(whole % 60).padStart(2, '0')}m`;
}

/** Today's timed logs of a behaviour (by the day cutoff), newest first. */
export function getTodayTimedLogs(behavior: BehaviorEntry, now: number, dayCutoffHour = 0): LogEntry[] {
  const today = toDateString(new Date(now), dayCutoffHour);
  return behavior.logs
    .filter(log => hasTimedLogRange(log) && toDateString(new Date(log.timestamp), dayCutoffHour) === today)
    .sort((a, b) => b.timestamp - a.timestamp);
}

export function getTotalLogDurationMs(logs: LogEntry[]): number {
  return logs.reduce((total, log) => total + getLogDurationMs(log), 0);
}

/**
 * Start time for a picked clock time: same day as the current start, but never in the future
 * (a time later than now means yesterday, e.g. picking 11:50 PM at 12:10 AM).
 */
export function resolveTimerStart(currentStart: number, hours: number, minutes: number, now: number): number {
  const date = new Date(currentStart);
  date.setHours(hours, minutes, 0, 0);
  if (date.getTime() > now) date.setDate(date.getDate() - 1);
  return date.getTime();
}

/** resolveTimerStart from a time of day in seconds (as the in-app time picker reports it). */
export function resolveTimerStartFromSeconds(currentStart: number, totalSeconds: number, now: number): number {
  const minutesOfDay = Math.floor(Math.max(0, totalSeconds) / 60) % (24 * 60);
  return resolveTimerStart(currentStart, Math.floor(minutesOfDay / 60), minutesOfDay % 60, now);
}

/** How the running timer is laid out: the phone's single column, or the wide-window grid at three sizes. */
export type TimerLayout = 'phone' | 'wide' | 'medium' | 'narrow';
/**
 * Timer layout by the shared column rule (REC-60): portrait is one column (the phone layout, or the wide-window
 * column beside the rail), landscape keeps the ring beside the cards and adds a third column from THREE_COLUMN_MIN.
 */
export function getTimerLayout(isWide: boolean, landscape: boolean, width: number): TimerLayout {
  const columns = getColumns(landscape, width, 3);
  if (columns === 3) return 'wide';
  if (columns === 2) return 'medium';
  return isWide ? 'narrow' : 'phone';
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Start of the operational day (by the day cutoff) that `now` falls in. */
export function getOperationalDayStart(now: number, dayCutoffHour = 0): number {
  return getDayStartTimestamp(toDateString(new Date(now), dayCutoffHour), dayCutoffHour);
}

export interface DayStripSegment {
  key: string;
  /** Share of the day (0-1) where the session starts. */
  left: number;
  /** Share of the day (0-1) the session covers. */
  width: number;
  current: boolean;
}

/** Sessions placed on a one-day strip that starts at `dayStart`, clipped to the day. The session on the clock comes last. */
export function getDayStripSegments(
  logs: LogEntry[],
  dayStart: number,
  current?: { start: number; end: number },
): DayStripSegment[] {
  const dayEnd = dayStart + DAY_MS;
  const toSegment = (key: string, start: number, end: number, isCurrent: boolean): DayStripSegment | undefined => {
    const from = Math.max(dayStart, start);
    const to = Math.min(dayEnd, end);
    if (to <= from) return undefined;
    return { key, left: (from - dayStart) / DAY_MS, width: (to - from) / DAY_MS, current: isCurrent };
  };
  const segments = logs
    .filter(hasTimedLogRange)
    .map(log => toSegment(log.id, log.timestamp, log.endTimestamp ?? log.timestamp, false));
  if (current) segments.push(toSegment('current', current.start, current.end, true));
  return segments.filter((segment): segment is DayStripSegment => segment != null);
}

/** Average timed duration per day over the `days` full days before today (days with no sessions count as 0). */
export function getRecentDailyAverageMs(behavior: BehaviorEntry, now: number, dayCutoffHour = 0, days = 7): number {
  if (days <= 0) return 0;
  const today = toDateString(new Date(now), dayCutoffHour);
  const from = getDayStartTimestamp(addDaysToDateString(today, -days), dayCutoffHour);
  const to = getDayStartTimestamp(today, dayCutoffHour);
  const total = behavior.logs
    .filter(log => hasTimedLogRange(log) && log.timestamp >= from && log.timestamp < to)
    .reduce((sum, log) => sum + getLogDurationMs(log), 0);
  return total / days;
}

/** Short hour label for the day strip: "4a", "10a", "4p", "12p". */
export function formatShortHour(hour: number): string {
  const h = ((Math.round(hour) % 24) + 24) % 24;
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve}${h < 12 ? 'a' : 'p'}`;
}

/** Hour labels under the day strip, every 6 hours from the day cutoff to the next one. */
export function getDayStripHourLabels(dayCutoffHour: number): string[] {
  return [0, 6, 12, 18, 24].map(offset => formatShortHour(dayCutoffHour + offset));
}

/** The sub the timer's time is for: the picked one if the behaviour still has it, else the default one (if any). */
export function resolveTimerSubId(behavior: BehaviorEntry, subId: string | undefined): string | undefined {
  if (subId && behavior.subBehaviors?.some(sub => sub.id === subId)) return subId;
  return getDefaultSubId(behavior);
}

/** Sub chips show their full names when the whole row fits on one line. Unmeasured (0) shows only the picked name. */
export function canShowAllSubNames(fullRowWidth: number, availableWidth: number): boolean {
  return fullRowWidth > 0 && availableWidth > 0 && fullRowWidth <= availableWidth;
}

/** Timer of a behavior that is on the clock: running, stopped but not yet logged, or paused. */
export interface BehaviorTimerState {
  startTimestamp: number | undefined;
  stopTimestamp: number | undefined;
  pausedAt: number | undefined;
  subId: string | undefined;
  /** It is the timer open on the Timer screen (otherwise parked). */
  isCurrent: boolean;
}

interface TimerSessionLike {
  lockedBehaviorId: string | undefined;
  startTimestamp: number | undefined;
  stopTimestamp: number | undefined;
  pausedAt: number | undefined;
  subId?: string | undefined;
}

/** The open and parked timers of `behaviorId`, for showing them on its details view. */
export function getBehaviorTimers(
  current: TimerSessionLike,
  parked: TimerSessionLike[],
  behaviorId: string,
): BehaviorTimerState[] {
  const toState = (session: TimerSessionLike, isCurrent: boolean): BehaviorTimerState => ({
    startTimestamp: session.startTimestamp,
    stopTimestamp: session.stopTimestamp,
    pausedAt: session.pausedAt,
    subId: session.subId,
    isCurrent,
  });
  const result: BehaviorTimerState[] = [];
  if (current.lockedBehaviorId === behaviorId && (current.startTimestamp != null || current.pausedAt != null)) {
    result.push(toState(current, true));
  }
  for (const session of parked) {
    if (session.lockedBehaviorId === behaviorId) result.push(toState(session, false));
  }
  return result;
}
