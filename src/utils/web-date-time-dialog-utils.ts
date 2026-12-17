export type WebPickerMode = 'date' | 'time';

const pad = (n: number) => String(n).padStart(2, '0');

/** The browser input type for a picker mode. */
export function webInputType(mode: WebPickerMode | undefined): 'date' | 'time' {
  return mode === 'date' ? 'date' : 'time';
}

/** The value of an <input type="date"> or <input type="time"> for a date, in local time. */
export function toWebInputValue(mode: WebPickerMode | undefined, date: Date): string {
  if (webInputType(mode) === 'date') return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * The picked date, like the Android dialog gives it: a picked day keeps the clock time of base, and a picked
 * clock time keeps the day of base. Undefined when the input is empty or incomplete.
 */
export function fromWebInputValue(mode: WebPickerMode | undefined, base: Date, value: string): Date | undefined {
  const picked = new Date(base.getTime());
  if (webInputType(mode) === 'date') {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return undefined;
    const [, y, m, d] = match.map(Number);
    picked.setFullYear(y, m - 1, d);
    return picked;
  }
  const match = /^(\d{2}):(\d{2})/.exec(value);
  if (!match) return undefined;
  const [, h, m] = match.map(Number);
  if (h > 23 || m > 59) return undefined;
  picked.setHours(h, m, 0, 0);
  return picked;
}

/** Title over the web picker dialog. */
export function webPickerTitle(mode: WebPickerMode | undefined): string {
  return webInputType(mode) === 'date' ? 'Pick a date' : 'Pick a time';
}

export type TimePeriod = 'AM' | 'PM';

export interface WebTimeParts {
  /** 0-23 in 24-hour mode, 1-12 in 12-hour mode. */
  hour: number;
  minute: number;
  /** Only set in 12-hour mode. */
  period?: TimePeriod;
}

/** The hour, minute and AM/PM of a date, as the web time picker's selects show them. */
export function toWebTimeParts(date: Date, hour12: boolean): WebTimeParts {
  const h = date.getHours();
  const minute = date.getMinutes();
  if (!hour12) return { hour: h, minute };
  return { hour: h % 12 === 0 ? 12 : h % 12, minute, period: h >= 12 ? 'PM' : 'AM' };
}

/** The picked clock time keeping the day of base. Undefined when a part is out of range. */
export function fromWebTimeParts(base: Date, parts: WebTimeParts, hour12: boolean): Date | undefined {
  const { hour, minute, period } = parts;
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || minute < 0 || minute > 59) return undefined;
  let h24 = hour;
  if (hour12) {
    if (hour < 1 || hour > 12) return undefined;
    h24 = (hour % 12) + (period === 'PM' ? 12 : 0);
  } else if (hour < 0 || hour > 23) return undefined;
  const picked = new Date(base.getTime());
  picked.setHours(h24, minute, 0, 0);
  return picked;
}
