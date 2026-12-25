import type { SidebarSide } from '../types/sidebar';

/**
 * Wide-window layouts (web, tablets, landscape). One rule for every screen (REC-60):
 * portrait windows get one column, landscape windows always get at least two, and three from THREE_COLUMN_MIN.
 */

/** Widest a multi-pane screen grows before it centres with margins. */
export const WIDE_CONTENT_MAX = 1180;
/** Widest a single reading column (timelines, task lists) grows. */
export const NARROW_CONTENT_MAX = 760;
/** Behaviour cards on Routines: narrowest column before the grid drops a column. */
export const BEHAVIOR_CARD_MIN = 320;
/** Widest a sheet grows when shown as a centred dialog on wide windows (e.g. the mood / body check-in). */
export const WIDE_DIALOG_MAX = 560;
/** Widest a floating toast or notice card (reminders, unlocks) grows on wide windows, centred over the page. */
export const WIDE_TOAST_MAX = 420;
/** Widest a bottom action bar (select mode, Log buttons) grows on wide windows, centred over the page. */
export const WIDE_BAR_MAX = WIDE_DIALOG_MAX;
/** Content width from which screens with three things to show (Timer, Tasks, lists) use three columns. */
export const THREE_COLUMN_MIN = 1000;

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

/** A window wider than it is tall. Android phones are locked to portrait, so this means web windows and tablets. */
export function isLandscape(width: number, height: number): boolean {
  return width > height;
}

/**
 * Columns a screen uses: one in portrait, two in landscape, and three from THREE_COLUMN_MIN of content when the
 * screen has three things to show (`maxCols` 3).
 */
export function getColumns(landscape: boolean, contentWidth: number, maxCols: 2 | 3 = 2): 1 | 2 | 3 {
  if (!landscape) return 1;
  if (maxCols >= 3 && contentWidth >= THREE_COLUMN_MIN) return 3;
  return 2;
}

/**
 * Columns of a card grid: as many `minItem` cards as fit, never fewer than two in landscape, `portraitCols` in
 * portrait (one unless the screen has always shown small tiles side by side).
 */
export function getGridColumns(
  landscape: boolean,
  width: number,
  minItem: number,
  gap = 0,
  maxCols = 6,
  portraitCols = 1,
): number {
  if (!landscape) return portraitCols;
  return Math.max(2, gridColumns(width, minItem, gap, maxCols));
}

/** Widest the content grows: a reading column in portrait, the screen's own max in landscape. */
export function contentMaxWidth(landscape: boolean, maxWidth = WIDE_CONTENT_MAX): number {
  return landscape ? maxWidth : Math.min(maxWidth, NARROW_CONTENT_MAX);
}

/** Order of timeline rows: oldest first (Now at the bottom), or flipped with Now on top. */
export function orderTimeline<T>(items: readonly T[], newestFirst: boolean): T[] {
  return newestFirst ? [...items].reverse() : [...items];
}

/** Widest a two-column form (New / Edit Behavior) grows before it centres. */
export const FORM_CONTENT_MAX = 1080;

/** Side panel (stats, subs, actions) on wide Behavior Details; the logs take the rest. */
export const DETAILS_SIDE_PANE_WIDTH = 380;

/** Widest the log form's date and time row grows in landscape while it sits above both columns. */
export const TIME_ROW_MAX = 560;
/** Form width from which the left column is wide enough to hold the date and time row. */
export const TIME_ROW_PANE_MIN_WIDTH = 860;

/** Whether the log form's date and time row sits at the top of the left column. `width` is 0 before the first layout. */
export function timeRowInPane(landscape: boolean, width: number): boolean {
  return landscape && (width === 0 || width >= TIME_ROW_PANE_MIN_WIDTH);
}

/** Splits items into `columns` runs in reading order (top to bottom, then the next column), as even as possible. */
export function splitIntoColumns<T>(items: readonly T[], columns: number): T[][] {
  const n = Math.max(1, Math.floor(columns));
  const result: T[][] = [];
  let start = 0;
  for (let col = 0; col < n; col++) {
    const size = Math.ceil((items.length - start) / (n - col));
    result.push(items.slice(start, start + size));
    start += size;
  }
  return result.filter(run => run.length > 0);
}

/**
 * Left and right offsets of a card that floats over the whole app (toasts, notices). It keeps
 * `edgeGap` to the window's sides and clears the rail or sidebar, so it centres over the page beside it.
 */
export function floatingCardInsets(
  edgeGap: number,
  sideNavWidth = 0,
  side: SidebarSide = 'left',
): { left: number; right: number } {
  const beside = Math.max(0, sideNavWidth) + edgeGap;
  return side === 'left' ? { left: beside, right: edgeGap } : { left: edgeGap, right: beside };
}
