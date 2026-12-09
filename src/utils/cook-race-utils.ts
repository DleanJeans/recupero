import type { LogEntry } from '../types/behavior';
import { toDateString } from './date-utils';

export interface CookRaceStats {
  /** Duration of the most recent timed session that ended before `before`. */
  lastMs?: number;
  /** Shortest timed session so far. */
  bestMs?: number;
}

function getDurationMs(log: LogEntry): number | undefined {
  return log.endTimestamp != null && log.endTimestamp > log.timestamp ? log.endTimestamp - log.timestamp : undefined;
}

/** The timed sessions of a dish's behaviour to race against. Sessions starting at or after `before` are ignored, and
 *  so are sessions on the same day as `before` (several sessions of one cook are not a "last time"). */
export function getCookRaceStats(logs: LogEntry[], before: number, dayCutoffHour = 0): CookRaceStats {
  const today = toDateString(new Date(before), dayCutoffHour);
  const timed = logs
    .filter(
      log =>
        log.timestamp < before &&
        getDurationMs(log) != null &&
        toDateString(new Date(log.timestamp), dayCutoffHour) !== today,
    )
    .sort((a, b) => b.timestamp - a.timestamp);
  if (timed.length === 0) return {};
  const durations = timed.map(log => getDurationMs(log) as number);
  return { lastMs: durations[0], bestMs: Math.min(...durations) };
}

/** Fraction of the last time used so far: 1 means level with last time, above 1 is slower. */
export function getRaceProgress(elapsedMs: number, lastMs: number): number {
  return lastMs > 0 ? elapsedMs / lastMs : 0;
}
