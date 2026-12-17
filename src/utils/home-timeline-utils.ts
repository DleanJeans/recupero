import type { BehaviorEntry } from '../types/behavior';
import { type DayLogEntry, getBehaviorLogsForDate } from './behavior-utils';
import { toDateString } from './date-utils';
import { WAKE_MIN_SLEEP_MINUTES } from './google-health-utils';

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

/** One row on the Timeline: a log, or the Wake Up node synthesised at the end of a main sleep. */
export interface TimelineItem {
  key: string;
  time: number;
  entry: DayLogEntry;
  wake: boolean;
}

/** Logs plus a Wake Up node at the end of each main (not nap) sleep, oldest first. */
export function buildTimelineItems(entries: DayLogEntry[]): TimelineItem[] {
  const items: TimelineItem[] = [];
  for (const entry of entries) {
    items.push({ key: entry.log.id, time: entry.log.timestamp, entry, wake: false });
    const { log } = entry;
    if (log.sleep && log.endTimestamp != null && log.sleep.asleepMinutes >= WAKE_MIN_SLEEP_MINUTES) {
      items.push({ key: `${log.id}:wake`, time: log.endTimestamp, entry, wake: true });
    }
  }
  return items.sort((a, b) => a.time - b.time || Number(a.wake) - Number(b.wake));
}
