import { formatCompactDate, formatTime } from './time-utils';

const pad = (n: number) => String(n).padStart(2, '0');

/** "Dec 11, 9:41 PM" for a date-and-time box. */
export function formatDateTimeLabel(timestamp: number): string {
  return `${formatCompactDate(timestamp)}, ${formatTime(timestamp)}`;
}

/** The value of an <input type="datetime-local"> for a timestamp, in local time. */
export function toDateTimeLocalValue(timestamp: number): string {
  const d = new Date(timestamp);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Reads an <input type="datetime-local"> value as a local timestamp, or undefined when it is incomplete. */
export function fromDateTimeLocalValue(value: string): number | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!match) return undefined;
  const [, y, mo, d, h, mi] = match.map(Number);
  return new Date(y, mo - 1, d, h, mi).getTime();
}
