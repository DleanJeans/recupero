import type { BehaviorEntry, LogEntry, MetadataField } from '../types/behavior';
import type { CueRef } from '../types/cue';
import { placeCueRef } from './cue-utils';
import { getMetadataFieldUnit } from './metadata-calculation-utils';
import { buildLogMetadataDisplay } from './metadata-list-display-utils';

/** "Most logged here" counts logs from this many days back, so old habits drop off. */
export const PLACE_SORT_WINDOW_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Which saved place "Most logged here" ranks by: 'auto' = the place the phone is in now, else a place id. */
export type SortPlaceChoice = 'auto' | string;

export interface PlaceLogStats {
  count: number;
  /** Newest log at the place, for the "Last: …" values on the card. */
  lastLog?: LogEntry;
}

/** Stats per logs array (logs are replaced, never mutated), keyed by place ref + window start day, so a
 *  re-sort only scans behaviours whose logs changed. */
const statsCache = new WeakMap<LogEntry[], Map<string, PlaceLogStats>>();

/** How often a behaviour was logged at the place in the window, and its newest log there. */
export function getPlaceLogStats(behavior: BehaviorEntry, ref: CueRef, now: number): PlaceLogStats {
  const sinceDay = Math.floor((now - PLACE_SORT_WINDOW_DAYS * DAY_MS) / DAY_MS);
  const key = `${ref}|${sinceDay}`;
  let byKey = statsCache.get(behavior.logs);
  const cached = byKey?.get(key);
  if (cached) return cached;
  const since = sinceDay * DAY_MS;
  let count = 0;
  let lastLog: LogEntry | undefined;
  for (const log of behavior.logs) {
    if (log.timestamp < since || !log.cues || !log.cues.includes(ref)) continue;
    count++;
    if (!lastLog || log.timestamp > lastLog.timestamp) lastLog = log;
  }
  const stats = { count, lastLog };
  if (!byKey) {
    byKey = new Map();
    statsCache.set(behavior.logs, byKey);
  }
  byKey.set(key, stats);
  return stats;
}

/** Behaviours logged at the place, most logs first; ties go to the most recent there, then by name. */
export function sortBehaviorsByPlace(
  behaviors: BehaviorEntry[],
  placeId: string,
  now: number,
): { behaviors: BehaviorEntry[]; stats: Map<string, PlaceLogStats> } {
  const ref = placeCueRef(placeId);
  const stats = new Map<string, PlaceLogStats>();
  for (const behavior of behaviors) {
    const s = getPlaceLogStats(behavior, ref, now);
    if (s.count > 0) stats.set(behavior.id, s);
  }
  const sorted = behaviors
    .filter(b => stats.has(b.id))
    .sort((a, b) => {
      const sa = stats.get(a.id)!;
      const sb = stats.get(b.id)!;
      return (
        sb.count - sa.count ||
        (sb.lastLog?.timestamp ?? 0) - (sa.lastLog?.timestamp ?? 0) ||
        a.name.localeCompare(b.name)
      );
    });
  return { behaviors: sorted, stats };
}

/** The values of a log as one short line, e.g. "20 reps · 350 kcal". Big value first, at most `max` values. */
export function formatLogValuesShort(
  fields: MetadataField[] | undefined,
  log: LogEntry | undefined,
  max = 2,
): string | undefined {
  if (!log) return undefined;
  const display = buildLogMetadataDisplay(fields, log.metadata);
  const items = [...(display.big && display.big.amount !== 0 ? [display.big] : []), ...display.texts, ...display.bars];
  const parts = items.slice(0, max).map(item => {
    const unit = getMetadataFieldUnit(item.field);
    return unit ? `${item.text} ${unit}` : `${item.text} ${item.field.label.toLowerCase()}`;
  });
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

/** The place "Most logged here" uses: the picked place if it still exists, else the detected one. */
export function resolveSortPlaceId(
  choice: SortPlaceChoice,
  detectedPlaceId: string | null,
  placeIds: string[],
): string | null {
  if (choice !== 'auto') return placeIds.includes(choice) ? choice : detectedPlaceId;
  return detectedPlaceId;
}
