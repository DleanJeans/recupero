/** Maths of the Adenosine look-back ruler: days along a log scale, so short windows get fine steps. */
export const LOOKBACK_MIN_DAYS = 3;
export const LOOKBACK_MAX_DAYS = 365;
/** Width of the whole scale, from the shortest to the longest window. */
export const LOOKBACK_RULER_WIDTH = 900;

const LOG_RANGE = Math.log(LOOKBACK_MAX_DAYS / LOOKBACK_MIN_DAYS);
const MAJOR_DAYS: ReadonlyArray<{ days: number; label: string }> = [
  { days: 3, label: '3d' },
  { days: 7, label: '7d' },
  { days: 14, label: '14d' },
  { days: 30, label: '1mo' },
  { days: 60, label: '2mo' },
  { days: 90, label: '3mo' },
  { days: 180, label: '6mo' },
  { days: 365, label: '1y' },
];
/** Past this, only every 5th day gets a tick. */
const EVERY_DAY_TICKS_UP_TO = 30;

export function clampLookbackDays(days: number): number {
  return Math.max(LOOKBACK_MIN_DAYS, Math.min(LOOKBACK_MAX_DAYS, Math.round(days)));
}

/** Scroll offset (from the scale's start) at which `days` sits under the needle. */
export function lookbackToOffset(days: number): number {
  return (Math.log(clampLookbackDays(days) / LOOKBACK_MIN_DAYS) / LOG_RANGE) * LOOKBACK_RULER_WIDTH;
}

export function offsetToLookback(offset: number): number {
  return clampLookbackDays(LOOKBACK_MIN_DAYS * Math.exp((offset / LOOKBACK_RULER_WIDTH) * LOG_RANGE));
}

export interface RulerTick {
  days: number;
  x: number;
  /** Set on the labelled ticks. */
  label?: string;
}

export function getRulerTicks(): RulerTick[] {
  const ticks: RulerTick[] = [];
  for (let days = LOOKBACK_MIN_DAYS; days <= LOOKBACK_MAX_DAYS; days++) {
    const label = MAJOR_DAYS.find(major => major.days === days)?.label;
    if (days > EVERY_DAY_TICKS_UP_TO && days % 5 !== 0 && label == null) continue;
    ticks.push({ days, x: lookbackToOffset(days), label });
  }
  return ticks;
}

/** "12 days", "3 months", "1 year". Months only for exact chip values, so no two ruler steps read the same. */
export function formatLookback(days: number): string {
  if (days >= 365) return '1 year';
  if (days === 90 || days === 180) return `${days / 30} months`;
  return `${days} days`;
}
