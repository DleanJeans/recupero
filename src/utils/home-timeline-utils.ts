import type { BehaviorEntry } from '../types/behavior';
import { type DayLogEntry, getBehaviorLogsForDate } from './behavior-utils';
import { toDateString } from './date-utils';
import { WAKE_MIN_SLEEP_MINUTES } from './google-health-utils';
import { MERGE_GAP_MS } from './wake-bonus-utils';

/** A main sleep that ended this close before the day began is last night's, for someone up before the cutoff. */
const EARLY_WAKE_MS = 3 * 3_600_000;
/** A Wake Up logged this close to the end of a sleep is the same waking. */
const OWN_WAKE_UP_MS = 3_600_000;
const WAKE_UP_NAME = /^wake[\s-]*up$/i;

/** Sleeps of one night: parts less than an hour apart, as the wake-up bonus joins them. */
interface Night {
  parts: DayLogEntry[];
  end: number;
  asleepMinutes: number;
}

function groupNights(sleeps: DayLogEntry[]): Night[] {
  const nights: Night[] = [];
  for (const entry of [...sleeps].sort((a, b) => a.log.timestamp - b.log.timestamp)) {
    const { timestamp, endTimestamp = timestamp, sleep } = entry.log;
    const asleep = sleep?.asleepMinutes ?? 0;
    const night = nights.at(-1);
    if (night && timestamp - night.end <= MERGE_GAP_MS) {
      // Two logs over the same hours count once
      night.asleepMinutes =
        timestamp < night.end ? Math.max(night.asleepMinutes, asleep) : night.asleepMinutes + asleep;
      night.end = Math.max(night.end, endTimestamp);
      night.parts.push(entry);
    } else nights.push({ parts: [entry], end: endTimestamp, asleepMinutes: asleep });
  }
  return nights;
}

const isSynced = ({ log }: DayLogEntry) => log.sleep != null && log.endTimestamp != null;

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
  const sleeps = source.flatMap(behavior => behavior.logs.map(log => ({ log, behavior })).filter(isSynced));
  for (const night of groupNights(sleeps)) {
    const endsToday = toDateString(new Date(night.end), dayCutoffHour) === dateStr;
    const endsJustBefore =
      dayCutoffHour > 0 &&
      night.asleepMinutes >= WAKE_MIN_SLEEP_MINUTES &&
      toDateString(new Date(night.end + EARLY_WAKE_MS), dayCutoffHour) === dateStr;
    if (!endsToday && !endsJustBefore) continue;
    for (const entry of night.parts) if (!seen.has(entry.log.id)) entries.push(entry);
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
  const items: TimelineItem[] = entries.map(entry => ({
    key: entry.log.id,
    time: entry.log.timestamp,
    entry,
    wake: false,
  }));
  const ownWakeUps = entries.filter(entry => WAKE_UP_NAME.test(entry.behavior.name.trim()));
  for (const night of groupNights(entries.filter(isSynced))) {
    if (night.asleepMinutes < WAKE_MIN_SLEEP_MINUTES) continue;
    if (ownWakeUps.some(entry => Math.abs(entry.log.timestamp - night.end) <= OWN_WAKE_UP_MS)) continue;
    const entry = night.parts.find(part => part.log.endTimestamp === night.end) ?? night.parts[0];
    items.push({ key: `${entry.log.id}:wake`, time: night.end, entry, wake: true });
  }
  return items.sort((a, b) => a.time - b.time || Number(a.wake) - Number(b.wake));
}
