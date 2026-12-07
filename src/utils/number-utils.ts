/** Round a number to 2 decimal places, avoiding floating-point drift. */
export function roundTo2(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round(val * 100) / 100;
}

/** Short number for tight tables: whole numbers from 100 up, otherwise at most 1 decimal (181.28 -> 181, 6.38 -> 6.4). */
export function formatCompactNumber(val: number): string {
  if (!Number.isFinite(val)) return '0';
  if (Math.abs(val) >= 100) return String(Math.round(val));
  return String(Math.round(val * 10) / 10);
}
