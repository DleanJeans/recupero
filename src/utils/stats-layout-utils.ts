/** Horizontal inset shared by the Stats date row and the Day / 7 days / Month selector, so their edges line up. */
export const STATS_SIDE_INSET = 16;

/** Vertical gap between the Stats date row and the range selector. */
export const STATS_RANGE_GAP = 10;

/** Content width from which the date and the range selector fit in the Stats header row, beside the title and balance. */
export const STATS_HEADER_MIN_WIDTH = 900;
/** Content width from which the date and the range selector fit side by side on their own row. */
export const STATS_TOOLBAR_MIN_WIDTH = 640;
/** Width of the date control when it shares a row on wide windows. */
export const STATS_DATE_WIDTH = 360;
/** Width of the Day / 7 days / Month selector when it shares a row on wide windows. */
export const STATS_RANGE_WIDTH = 252;

/**
 * Where the Stats date and range selector sit:
 * - stacked: full-width rows, as on phones (portrait and narrow windows)
 * - toolbar: one row under the header
 * - header: in the header row, beside the title
 */
export type StatsLayout = 'stacked' | 'toolbar' | 'header';

/** Picks the Stats layout. `width` is the measured content width, 0 before the first layout pass. */
export function getStatsLayout(landscape: boolean, width: number): StatsLayout {
  if (!landscape) return 'stacked';
  if (width === 0 || width >= STATS_HEADER_MIN_WIDTH) return 'header';
  return width >= STATS_TOOLBAR_MIN_WIDTH ? 'toolbar' : 'stacked';
}
