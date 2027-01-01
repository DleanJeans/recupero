export const MIN_CUTOFF_HOUR = 0;
export const MAX_CUTOFF_HOUR = 8;

export function formatCutoffHour(hour: number, timeFormat: '12h' | '24h'): string {
  if (timeFormat === '24h') return `${String(hour).padStart(2, '0')}:00`;
  if (hour === 0) return 'Midnight';
  if (hour === 12) return 'Noon';
  return `${hour % 12} AM`;
}

export function clampCutoffHour(hour: number): number {
  return Math.max(MIN_CUTOFF_HOUR, Math.min(MAX_CUTOFF_HOUR, Math.round(hour)));
}

/** The unsaved hour to keep after a drag or tap: none when it is back on the saved one. */
export function nextCutoffDraft(next: number, saved: number): number | null {
  const hour = clampCutoffHour(next);
  return hour === saved ? null : hour;
}
