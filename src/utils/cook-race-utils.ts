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

export interface CookSessionTotals {
  /** Time of this cook's sessions: the meal's own logs, or logs on the same day as `cookDay`. */
  thisCookMs: number;
  /** Time of every timed log of the behaviour. */
  allMs: number;
}

/** Total cooking time of a dish's behaviour. `liveMs` is a timer that is not logged yet and counts for this cook. */
export function getCookSessionTotals(
  logs: LogEntry[],
  options: { batchId?: string; cookTimestamp: number; dayCutoffHour?: number; liveMs?: number },
): CookSessionTotals {
  const day = toDateString(new Date(options.cookTimestamp), options.dayCutoffHour ?? 0);
  let thisCookMs = options.liveMs ?? 0;
  let allMs = options.liveMs ?? 0;
  for (const log of logs) {
    const ms = getDurationMs(log);
    if (ms == null) continue;
    allMs += ms;
    const sameCook =
      options.batchId != null
        ? log.cookBatchId === options.batchId
        : log.cookBatchId == null && toDateString(new Date(log.timestamp), options.dayCutoffHour ?? 0) === day;
    if (sameCook) thisCookMs += ms;
  }
  return { thisCookMs, allMs };
}
