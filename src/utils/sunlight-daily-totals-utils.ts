import type { SunlightDay } from '../types/sunlight';
import { addDaysToDateString, toDateString } from './date-utils';

/** Finished days kept: about 13 months. */
export const SUNLIGHT_TOTALS_KEEP_DAYS = 400;

/**
 * Adds the finished days among `days` (today first) to the saved totals. Days that began before tracking did, or with
 * no position to work the sun out from, are left out: their minutes aren't known. Returns the same object when nothing
 * changed, so nothing is saved or synced.
 */
export function mergeSunlightTotals(
  saved: Readonly<Record<string, number>>,
  days: readonly Pick<SunlightDay, 'dayStart' | 'located' | 'minutes'>[],
  trackingSince: number,
): Record<string, number> {
  const next: Record<string, number> = { ...saved };
  for (const day of days.slice(1)) {
    if (!day.located || day.dayStart < trackingSince) continue;
    next[toDateString(new Date(day.dayStart))] = Math.round(day.minutes);
  }
  const oldest = days[0]
    ? addDaysToDateString(toDateString(new Date(days[0].dayStart)), -SUNLIGHT_TOTALS_KEEP_DAYS)
    : '';
  for (const date of Object.keys(next)) if (date < oldest) delete next[date];
  const same =
    Object.keys(next).length === Object.keys(saved).length &&
    Object.keys(next).every(date => next[date] === saved[date]);
  return same ? (saved as Record<string, number>) : next;
}
