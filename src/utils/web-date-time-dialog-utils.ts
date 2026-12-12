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
