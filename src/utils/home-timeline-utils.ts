import type { BehaviorEntry } from '../types/behavior';
import { type DayLogEntry, getBehaviorLogsForDate } from './behavior-utils';
import { toDateString } from './date-utils';

/**
 * Logs of one day, oldest first, for the Routines Timeline tab. Private behaviours drop out when hidden.
 * A synced sleep that ends today is included even though it started before the day began, so it sits
 * first, right before the Wake Up log.
 */
export function getTodayTimelineEntries(
  behaviors: BehaviorEntry[],
  dateStr: string,
  dayCutoffHour: number,
  hidePrivate: boolean,
): DayLogEntry[] {
  const source = hidePrivate ? behaviors.filter(b => !b.private) : behaviors;
  const entries = getBehaviorLogsForDate(source, dateStr, dayCutoffHour);
  const seen = new Set(entries.map(entry => entry.log.id));
  for (const behavior of source) {
    for (const log of behavior.logs) {
      if (!log.sleep || log.endTimestamp == null || seen.has(log.id)) continue;
      if (toDateString(new Date(log.endTimestamp), dayCutoffHour) === dateStr) entries.push({ log, behavior });
    }
  }
  return entries.sort((a, b) => a.log.timestamp - b.log.timestamp);
}
