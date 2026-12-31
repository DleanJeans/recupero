import { useSettingsStore } from '../store/settings-store';
import { toDateString, yesterday } from './date-utils';

import { Label, Unit } from './strings';

export const MS_PER_MINUTE = 60000;
export { MS_PER_DAY } from './date-utils';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function formatTime(timestamp: number, hour12?: boolean, showSeconds = false): string {
  const resolved = hour12 ?? useSettingsStore.getState().timeFormat === '12h';
  return new Date(timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    ...(showSeconds ? { second: '2-digit' } : {}),
    hour12: resolved,
  });
}

/** True when the app's time format setting is 24h, for the native time pickers' `is24Hour`. */
export function isTime24Hour(): boolean {
  return useSettingsStore.getState().timeFormat !== '12h';
}

/** Splits "4:39 PM" into { clock: "4:39", period: "PM" }; 24h times come back with an empty period. */
export function splitTimePeriod(formatted: string): { clock: string; period: string } {
  const match = formatted.match(/^(.*?)\s*([AaPp]\.?[Mm]\.?)$/);
  return match ? { clock: match[1], period: match[2] } : { clock: formatted, period: '' };
}

/** Short length of a session for list rows: "6m", "1h 12m"; "<1m" under a minute. */
export function formatSessionLength(ms: number): string {
  return ms < 60_000 ? '<1m' : formatDuration(ms);
}

export function formatTimeRange(
  startTimestamp: number,
  endTimestamp?: number,
  hour12?: boolean,
  showSeconds = false,
): string {
  const start = formatTime(startTimestamp, hour12, showSeconds);
  if (endTimestamp == null) return start;
  const end = formatTime(endTimestamp, hour12, showSeconds);
  return `${start} - ${end}`;
}

/** "3:30 – 4:06 PM": like formatTimeRange, but the first AM/PM is dropped when both ends share it. */
export function formatCompactTimeRange(startTimestamp: number, endTimestamp?: number, hour12?: boolean): string {
  const start = formatTime(startTimestamp, hour12);
  if (endTimestamp == null) return start;
  const end = formatTime(endTimestamp, hour12);
  const suffix = /\s?[AaPp]\.?\s?[Mm]\.?$/.exec(start)?.[0];
  const trimmed = suffix && end.endsWith(suffix) ? start.slice(0, -suffix.length) : start;
  return `${trimmed} – ${end}`;
}

export function formatCooldown(totalMinutes: number): string {
  if (!totalMinutes || totalMinutes <= 0 || isNaN(totalMinutes)) return '';
  if (totalMinutes < 60) return `${totalMinutes} min`;
  if (totalMinutes < 24 * 60) return `${Math.floor(totalMinutes / 60)}h`;
  if (totalMinutes < 7 * 24 * 60) return `${Math.floor(totalMinutes / (24 * 60))}d`;
  return `${Math.floor(totalMinutes / (7 * 24 * 60))}w`;
}

interface ElapsedInfo {
  date: Date;
  seconds: number;
  minutes: number;
  hours: number;
  days: number;
  weeks: number;
  months: number;
  years: number;
}

function computeElapsed(timestamp: number, nowMs = Date.now()): { now: Date } & ElapsedInfo {
  const now = new Date(nowMs);
  const date = new Date(timestamp);
  const elapsed = nowMs - timestamp;
  const seconds = Math.floor(elapsed / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const weeks = Math.floor(days / 7);
  const months = Math.floor(days / 30);
  const years = Math.floor(days / 365);
  return { now, date, seconds, minutes, hours, days, weeks, months, years };
}

function isSameCalendarDay(a: Date, b: Date, dayCutoffHour = 0): boolean {
  return toDateString(a, dayCutoffHour) === toDateString(b, dayCutoffHour);
}

function isPreviousCalendarMonth(now: Date, date: Date): boolean {
  return (
    (now.getMonth() === 0 && date.getFullYear() === now.getFullYear() - 1 && date.getMonth() === 11) ||
    (date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() - 1)
  );
}

/** Calendar-relative text label for a timestamp. Returns empty string when the
 *  time is too recent or too far for a specific label (use formatElapsedNumeric instead). */
export function formatElapsedText(timestamp: number | null): string {
  if (timestamp === null) return '';

  const { now, date, seconds, hours, days } = computeElapsed(timestamp);
  const dayCutoffHour = useSettingsStore.getState().dayCutoffHour;

  if (seconds < 60 || hours < 1) return '';

  if (isSameCalendarDay(date, now, dayCutoffHour)) return Label.TODAY;

  if (isSameCalendarDay(date, yesterday(now, dayCutoffHour))) return Label.YESTERDAY;

  if (days < 7) return DAY_NAMES[date.getDay()];

  if (isPreviousCalendarMonth(now, date)) return Label.LAST_MONTH;

  if (days < 14) return Label.LAST_WEEK;

  const { months } = computeElapsed(timestamp);
  if (date.getFullYear() === now.getFullYear() - 1 && months < 12) return Label.LAST_YEAR;

  return '';
}

/** Combined format: shows calendar text + numeric when both are available, otherwise just one. */
export function formatElapsed(timestamp: number | null): string {
  const text = formatElapsedText(timestamp);
  const numeric = formatElapsedNumeric(timestamp);
  return text ? `${text} · ${numeric}` : numeric;
}

/** Compact relative time label for a timestamp (e.g. "2h ago", "3d ago"). */
export function formatElapsedNumeric(timestamp: number | null, nowMs?: number): string {
  if (timestamp === null) return Label.NEVER;

  const { seconds, minutes, hours, days, weeks, months, years } = computeElapsed(timestamp, nowMs);

  if (seconds < 60) return Label.JUST_NOW;
  if (hours < 1) return `${minutes}${Unit.MIN}${Label.AGO}`;
  if (days < 1) return sub(`${hours}${Unit.HOUR}`, minutes % 60, Unit.MIN);
  if (days < 7) return sub(`${days}${Unit.DAY}`, hours % 24, Unit.HOUR);
  if (days < 60) return sub(`${weeks}${Unit.WEEK}`, days % 7, Unit.DAY);
  if (months < 12) return sub(`${months}${Unit.MONTH}`, days % 30, Unit.DAY);
  return sub(`${years}${Unit.YEAR}`, Math.floor((days % 365) / 30), Unit.MONTH);
}

/** Append a sub-unit when non-zero: e.g. sub("3d", 5, "h") → "3d 5h ago". */
function sub(primary: string, remaining: number, unit: string): string {
  if (remaining > 0) return `${primary} ${remaining}${unit}${Label.AGO}`;
  return `${primary}${Label.AGO}`;
}

/** Compact date string for timeline: returns "Mar 5" for older-than-yesterday timestamps. */
export function formatCompactDate(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** Check if a timestamp is from a previous calendar day (not today, not yesterday). */
export function isOlderThanYesterday(timestamp: number): boolean {
  const now = new Date();
  const date = new Date(timestamp);
  const dayCutoffHour = useSettingsStore.getState().dayCutoffHour;
  const y = yesterday(now, dayCutoffHour);
  return toDateString(date, dayCutoffHour) < toDateString(y);
}

export function formatDuration(ms: number, showSeconds = false): string {
  const totalSeconds = Math.floor(ms / 1000);
  if (totalSeconds < 60) return showSeconds ? `${totalSeconds}s` : `0${Unit.MIN}`;

  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const withSeconds = (value: string) => (showSeconds && seconds > 0 ? `${value} ${seconds}s` : value);

  if (days > 0) {
    const remainingHours = hours % 24;
    const remainingMinutes = minutes % 60;
    if (remainingHours > 0) {
      return withSeconds(`${days}${Unit.DAY} ${remainingHours}${Unit.HOUR}`);
    }
    if (remainingMinutes > 0) {
      return withSeconds(`${days}${Unit.DAY} ${remainingMinutes}${Unit.MIN}`);
    }
    return withSeconds(`${days}${Unit.DAY}`);
  }

  if (hours > 0) {
    const remainingMinutes = minutes % 60;
    return withSeconds(
      remainingMinutes > 0 ? `${hours}${Unit.HOUR} ${remainingMinutes}${Unit.MIN}` : `${hours}${Unit.HOUR}`,
    );
  }

  return withSeconds(`${minutes}${Unit.MIN}`);
}

/** Length in hours however long it is: "139h 20m" (formatDuration turns that into days); "<1m" under a minute. */
export function formatHours(ms: number): string {
  if (ms < MS_PER_MINUTE) return ms > 0 ? '<1m' : `0${Unit.MIN}`;
  const minutes = Math.round(ms / MS_PER_MINUTE);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}${Unit.MIN}`;
  return rest > 0 ? `${hours}${Unit.HOUR} ${rest}${Unit.MIN}` : `${hours}${Unit.HOUR}`;
}

/** Running clock for a timer: "40:05", or "1:02:09" from an hour on. */
export function formatClockDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const pad = (value: number) => String(value).padStart(2, '0');
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}
