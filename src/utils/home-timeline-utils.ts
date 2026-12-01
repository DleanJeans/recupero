import type { BehaviorEntry } from '../types/behavior';
import { type DayLogEntry, getBehaviorLogsForDate } from './behavior-utils';

/** Logs of one day, oldest first, for the Routines Timeline tab. Private behaviours drop out when hidden. */
export function getTodayTimelineEntries(
  behaviors: BehaviorEntry[],
  dateStr: string,
  dayCutoffHour: number,
  hidePrivate: boolean,
): DayLogEntry[] {
  const source = hidePrivate ? behaviors.filter(b => !b.private) : behaviors;
  return getBehaviorLogsForDate(source, dateStr, dayCutoffHour).reverse();
}
