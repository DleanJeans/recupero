/**
 * Wide-window layouts (web, tablets, landscape). Phone portrait (bottom tab bar) keeps one full-width column.
 */

/** Widest a multi-pane screen grows before it centres with margins. */
export const WIDE_CONTENT_MAX = 1180;
/** Widest a single reading column (timelines, task lists) grows. */
export const NARROW_CONTENT_MAX = 760;
/** Behaviour cards on Routines: narrowest column before the grid drops a column. */
export const BEHAVIOR_CARD_MIN = 320;
/** Widest a sheet grows when shown as a centred dialog on wide windows (e.g. the mood / body check-in). */
export const WIDE_DIALOG_MAX = 560;
/** Width at which a screen splits into two panes (side panel + main). */
export const TWO_PANE_MIN = 900;

/** How many columns of at least `minItem` wide fit in `width` with `gap` between them (1..maxCols). */
export function gridColumns(width: number, minItem: number, gap = 0, maxCols = 6): number {
  if (!Number.isFinite(width) || width <= 0 || minItem <= 0) return 1;
  const cols = Math.floor((width + gap) / (minItem + gap));
  return Math.max(1, Math.min(maxCols, cols));
}

/** Splits items into rows of `size`; the last row may be shorter. */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  const n = Math.max(1, Math.floor(size));
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += n) rows.push(items.slice(i, i + n));
  return rows;
}

/** Whether a content area of this width should use two panes. */
export function isTwoPane(width: number): boolean {
  return width >= TWO_PANE_MIN;
}

/** Order of timeline rows: oldest first (Now at the bottom), or flipped with Now on top. */
export function orderTimeline<T>(items: readonly T[], newestFirst: boolean): T[] {
  return newestFirst ? [...items].reverse() : [...items];
}

/** Widest a two-column form (New / Edit Behavior) grows before it centres. */
export const FORM_CONTENT_MAX = 1080;

/** Side panel (stats, subs, actions) on wide Behavior Details; the logs take the rest. */
export const DETAILS_SIDE_PANE_WIDTH = 380;
