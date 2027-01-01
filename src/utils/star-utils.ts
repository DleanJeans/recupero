import type { BehaviorEntry, LogEntry, StarMoneyMultipliers, StarPeriod } from '../types/behavior';
import { getMonthStart, getWeekStart, toDateString } from './date-utils';

export const DEFAULT_STAR_THRESHOLDS: [number, number, number] = [1, 3, 5];
export const DEFAULT_STAR_MONEY_MULTIPLIERS: StarMoneyMultipliers = [1, 1, 1];

/** Returns the behavior's star thresholds, or `undefined` when the
 *  feature is off (i.e. `starThresholds` is not set on the behavior). */
export function getThresholds(behavior: BehaviorEntry): [number, number | null, number | null] | undefined {
  return behavior.starThresholds;
}

/** Effective evaluation period for a behavior's star thresholds. Defaults
 *  to `'day'` for v1 stored data that predates `starPeriod`. */
export function getStarPeriod(behavior: BehaviorEntry): StarPeriod {
  return behavior.starPeriod ?? 'day';
}

/** Inclusive `[start, end]` date-string range for the calendar period
 *  that contains `dateStr`:
 *  - `'day'`:   start === end === dateStr
 *  - `'week'`:  Sun–Sat week (en-US)
 *  - `'month'`: first–last day of the calendar month */
export function getPeriodRange(period: StarPeriod, dateStr: string): { start: string; end: string } {
  if (period === 'day') return { start: dateStr, end: dateStr };
  if (period === 'week') {
    const start = getWeekStart(dateStr);
    const startDate = new Date(start);
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 6);
    return { start, end: toDateString(endDate) };
  }
  const start = getMonthStart(dateStr);
  const startDate = new Date(start);
  const endDate = new Date(startDate.getFullYear(), startDate.getMonth() + 1, 0);
  return { start, end: toDateString(endDate) };
}

export function getStarPeriodLogCountLabel(
  period: StarPeriod,
  lastLogDateStr: string | null,
  todayStr: string,
): string | null {
  if (!lastLogDateStr) return null;
  if (period === 'day') return lastLogDateStr === todayStr ? 'Today' : null;
  if (period === 'week') return getWeekStart(lastLogDateStr) === getWeekStart(todayStr) ? 'This week' : null;
  return null;
}

export function getNextStarThreshold(logCount: number, thresholds: readonly (number | null)[]): number | undefined {
  const configuredThresholds = thresholds.filter((threshold): threshold is number => threshold != null);
  return configuredThresholds.find(threshold => logCount < threshold) ?? configuredThresholds.at(-1);
}

/** "Today: 2/3"-style label for the next star threshold, or null when the
 *  behavior has no thresholds. `targetDateStr` picks the star period;
 *  the period prefix only shows when the last log falls in the current one. */
export function getStarLogCountSummary(
  behavior: BehaviorEntry,
  targetDateStr: string,
  todayStr: string,
  dayCutoffHour: number,
): string | null {
  const thresholds = getThresholds(behavior);
  if (!thresholds) return null;
  const starPeriod = getStarPeriod(behavior);
  const logCount = getLogCountForPeriod(behavior, starPeriod, targetDateStr, dayCutoffHour);
  const nextThreshold = getNextStarThreshold(logCount, thresholds);
  if (nextThreshold == null) return null;
  const lastLogDateStr =
    behavior.lastTimestamp == null ? null : toDateString(new Date(behavior.lastTimestamp), dayCutoffHour);
  const periodLabel = getStarPeriodLogCountLabel(starPeriod, lastLogDateStr, todayStr);
  const progressLabel = `${logCount}/${nextThreshold}`;
  return periodLabel ? `${periodLabel}: ${progressLabel}` : progressLabel;
}

/** Number of stars earned (0..3) given a log count and the
 *  behavior's thresholds. A null at index 0 or 1 is a placeholder:
 *  it fills when the first non-null threshold to its right is met.
 *  Nulls with no real threshold to their right are dropped. Pure math;
 *  callers should only invoke this when thresholds are defined. */
export function getEarnedStars(logCount: number, thresholds: readonly (number | null)[]): number {
  if (Number.isNaN(logCount) || logCount < 0) return 0;
  let stars = 0;
  for (let i = thresholds.length - 1; i >= 0; i--) {
    const t = thresholds[i];
    if (t != null && logCount >= t) return i + 1;
  }
  return stars;
}

/** Logs for a given behavior that fall on a given local calendar date. */
export function getLogsForDate(behavior: BehaviorEntry, dateStr: string, dayCutoffHour = 0): LogEntry[] {
  return behavior.logs.filter(log => toDateString(new Date(log.timestamp), dayCutoffHour) === dateStr);
}

/** Logs for a given behavior whose timestamps fall inside the calendar
 *  `period` (daily / weekly / monthly) containing `dateStr`. */
export function getLogsForPeriod(
  behavior: BehaviorEntry,
  period: StarPeriod,
  dateStr: string,
  dayCutoffHour = 0,
): LogEntry[] {
  const { start, end } = getPeriodRange(period, dateStr);
  return behavior.logs.filter(log => {
    const d = toDateString(new Date(log.timestamp), dayCutoffHour);
    return d >= start && d <= end;
  });
}

export function getLogCountForPeriod(
  behavior: BehaviorEntry,
  period: StarPeriod,
  dateStr: string,
  dayCutoffHour = 0,
): number {
  const { start, end } = getPeriodRange(period, dateStr);
  let count = 0;

  for (const log of behavior.logs) {
    const d = toDateString(new Date(log.timestamp), dayCutoffHour);
    if (d >= start && d <= end) {
      count += 1;
    }
  }

  return count;
}

/** Sum of earned stars across all opted-in behaviors for a given date.
 *  Each behavior uses its own `starPeriod` (defaulting to `'day'`).
 *  Behaviors without `starThresholds` contribute 0. */
export function getTotalStarsForDate(behaviors: BehaviorEntry[], dateStr: string, dayCutoffHour = 0): number {
  let total = 0;
  for (const behavior of behaviors) {
    const thresholds = getThresholds(behavior);
    if (!thresholds) continue;
    const logCount = getLogCountForPeriod(behavior, getStarPeriod(behavior), dateStr, dayCutoffHour);
    total += getEarnedStars(logCount, thresholds);
  }
  return total;
}

export interface StarProgressSegment {
  /** Reps this segment covers (its flex weight). */
  span: number;
  /** 0..1 share of the segment that is filled. */
  fill: number;
  /** Count shown above the segment's right end. */
  label: number;
  /** True once the log count reaches `label`. */
  hit: boolean;
}

/** One segment per configured star threshold, each as wide as the reps it
 *  needs. When the count passes the top threshold, an extra full segment
 *  grows to fit it so the threshold marks slide left. */
export function getStarProgressSegments(
  logCount: number,
  thresholds: readonly (number | null)[],
): StarProgressSegment[] {
  const count = Number.isNaN(logCount) ? 0 : Math.max(0, logCount);
  const segments: StarProgressSegment[] = [];
  let prev = 0;
  for (const t of thresholds) {
    if (t == null || t <= prev) continue;
    const span = t - prev;
    segments.push({ span, fill: Math.min(Math.max(count - prev, 0), span) / span, label: t, hit: count >= t });
    prev = t;
  }
  if (segments.length > 0 && count > prev) {
    segments.push({ span: count - prev, fill: 1, label: count, hit: true });
  }
  return segments;
}

/** Short row label for the star progress bar: "Today" for the current day,
 *  otherwise the period name. */
const PERIOD_SUFFIXES = { week: ' wk', month: ' mo' } as const;

/** "3/5" beside the target bar; undefined without a target. With identity icons in the label's place,
 *  a week or month target says so after its number. */
export function getStarProgressValue(
  behavior: BehaviorEntry,
  dateStr: string,
  dayCutoffHour: number,
  hasIdentityIcons: boolean,
): string | undefined {
  const thresholds = getThresholds(behavior);
  if (!thresholds) return undefined;
  const period = getStarPeriod(behavior);
  const logCount = getLogCountForPeriod(behavior, period, dateStr, dayCutoffHour);
  const next = getNextStarThreshold(logCount, thresholds);
  if (next == null) return undefined;
  return `${logCount}/${next}${hasIdentityIcons && period !== 'day' ? PERIOD_SUFFIXES[period] : ''}`;
}

export function getStarProgressLabel(period: StarPeriod, targetDateStr: string, todayStr: string): string {
  if (period === 'week') return 'Week';
  if (period === 'month') return 'Month';
  return targetDateStr === todayStr ? 'Today' : 'Day';
}
