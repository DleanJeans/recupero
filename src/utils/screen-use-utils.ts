import type { ScreenUseDay } from '../types/screen-use';

export type ScreenUseSort = 'last' | 'opens' | 'time';

export interface ScreenUseRow {
  screenId: string;
  opens: number;
  ms: number;
  /** Last opening ever, whatever the range; null if never. */
  lastAt: number | null;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Adds openings or time to the record of this screen, day and device, making it if needed. */
export function addScreenUse(
  days: readonly ScreenUseDay[],
  visit: { screenId: string; day: string; deviceId: string; at: number },
  add: { opens?: number; ms?: number },
): ScreenUseDay[] {
  const id = `${visit.day}|${visit.screenId}|${visit.deviceId}`;
  const found = days.find(entry => entry.id === id);
  const entry: ScreenUseDay = {
    id,
    screenId: visit.screenId,
    day: visit.day,
    opens: (found?.opens ?? 0) + (add.opens ?? 0),
    ms: (found?.ms ?? 0) + (add.ms ?? 0),
    lastAt: Math.max(found?.lastAt ?? 0, visit.at),
  };
  return found ? days.map(other => (other.id === id ? entry : other)) : [...days, entry];
}

/** A row per screen, counting openings and time from `fromDay` on (all of it when null). */
export function summarizeScreenUse(
  days: readonly ScreenUseDay[],
  screenIds: readonly string[],
  fromDay: string | null,
): ScreenUseRow[] {
  const rows = new Map<string, ScreenUseRow>(
    screenIds.map(screenId => [screenId, { screenId, opens: 0, ms: 0, lastAt: null }]),
  );
  for (const entry of days) {
    const row = rows.get(entry.screenId);
    if (!row) continue;
    row.lastAt = Math.max(row.lastAt ?? 0, entry.lastAt);
    if (fromDay != null && entry.day < fromDay) continue;
    row.opens += entry.opens;
    row.ms += entry.ms;
  }
  return [...rows.values()];
}

/** Most neglected first (never opened at the top), or the other way round when flipped. Ties: longest ago first. */
export function sortScreenUse(rows: readonly ScreenUseRow[], sort: ScreenUseSort, flipped: boolean): ScreenUseRow[] {
  const byLast = (a: ScreenUseRow, b: ScreenUseRow) => (a.lastAt ?? 0) - (b.lastAt ?? 0);
  const compare = (a: ScreenUseRow, b: ScreenUseRow) => {
    if (sort === 'opens') return a.opens - b.opens || byLast(a, b);
    if (sort === 'time') return a.ms - b.ms || byLast(a, b);
    return byLast(a, b);
  };
  const sorted = [...rows].sort(compare);
  return flipped ? sorted.reverse() : sorted;
}

export function formatLastOpened(lastAt: number | null, now: number): string {
  if (lastAt == null) return 'Never opened';
  const ago = Math.max(0, now - lastAt);
  if (ago < MINUTE) return 'Just now';
  if (ago < HOUR) return `${Math.floor(ago / MINUTE)} min ago`;
  if (ago < DAY) return `${Math.floor(ago / HOUR)}h ago`;
  const count = Math.floor(ago / DAY);
  return `${count} day${count === 1 ? '' : 's'} ago`;
}

/** How neglected a screen is: a week or never, three days, or neither. */
export function neglectLevel(lastAt: number | null, now: number): 'high' | 'some' | 'none' {
  if (lastAt == null || now - lastAt >= 7 * DAY) return 'high';
  return now - lastAt >= 3 * DAY ? 'some' : 'none';
}
