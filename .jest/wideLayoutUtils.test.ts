import {
  chunk,
  contentMaxWidth,
  DETAILS_SIDE_PANE_WIDTH,
  FORM_CONTENT_MAX,
  floatingCardInsets,
  getColumns,
  getGridColumns,
  gridColumns,
  isLandscape,
  NARROW_CONTENT_MAX,
  orderTimeline,
  splitIntoColumns,
  THREE_COLUMN_MIN,
  timeRowInPane,
  WIDE_BAR_MAX,
  WIDE_CONTENT_MAX,
  WIDE_DIALOG_MAX,
  WIDE_TOAST_MAX,
} from '../src/utils/wide-layout-utils';

describe('gridColumns', () => {
  it('keeps one column on phone widths', () => {
    expect(gridColumns(358, 320, 11)).toBe(1);
  });
  it('fits as many columns as the minimum width allows', () => {
    expect(gridColumns(651, 320, 11)).toBe(2);
    expect(gridColumns(1300, 320, 11)).toBe(3);
  });
  it('caps columns and handles bad input', () => {
    expect(gridColumns(10000, 100, 0, 4)).toBe(4);
    expect(gridColumns(0, 320)).toBe(1);
    expect(gridColumns(Number.NaN, 320)).toBe(1);
  });
});

describe('chunk', () => {
  it('splits into rows with a shorter last row', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 3)).toEqual([]);
  });
});

describe('shared column rule (REC-60)', () => {
  it('uses one column in portrait at any width', () => {
    expect(isLandscape(820, 1180)).toBe(false);
    expect(getColumns(false, 1400, 3)).toBe(1);
    expect(getColumns(false, 300)).toBe(1);
  });
  it('never uses one column in landscape', () => {
    expect(isLandscape(915, 412)).toBe(true);
    expect(getColumns(true, 0)).toBe(2);
    expect(getColumns(true, 480, 3)).toBe(2);
    expect(getColumns(true, 2000)).toBe(2);
  });
  it('adds a third column from THREE_COLUMN_MIN for screens that have three', () => {
    expect(getColumns(true, THREE_COLUMN_MIN - 1, 3)).toBe(2);
    expect(getColumns(true, THREE_COLUMN_MIN, 3)).toBe(3);
    // A 1280px browser with the 232px sidebar has 1048px of content
    expect(getColumns(true, 1280 - 232, 3)).toBe(3);
    // A 1024px window with the 68px rail has 956px
    expect(getColumns(true, 1024 - 68, 3)).toBe(2);
  });
  it('keeps card grids at two or more in landscape and one in portrait', () => {
    expect(getGridColumns(true, 400, 320, 11)).toBe(2);
    expect(getGridColumns(true, 1300, 320, 11)).toBe(3);
    expect(getGridColumns(true, 10000, 100, 0, 4)).toBe(4);
    expect(getGridColumns(false, 1300, 320, 11)).toBe(1);
    expect(getGridColumns(false, 1300, 230, 8, 6, 2)).toBe(2);
  });
  it('caps portrait content at a reading width', () => {
    expect(contentMaxWidth(false)).toBe(NARROW_CONTENT_MAX);
    expect(contentMaxWidth(true)).toBe(WIDE_CONTENT_MAX);
    expect(contentMaxWidth(false, 500)).toBe(500);
  });
});

describe('orderTimeline', () => {
  it('flips to newest first without changing the input', () => {
    const items = [1, 2, 3];
    expect(orderTimeline(items, true)).toEqual([3, 2, 1]);
    expect(orderTimeline(items, false)).toEqual([1, 2, 3]);
    expect(items).toEqual([1, 2, 3]);
  });
});

describe('WIDE_DIALOG_MAX', () => {
  it('keeps centred dialogs narrower than a reading column', () => {
    expect(WIDE_DIALOG_MAX).toBeLessThan(NARROW_CONTENT_MAX);
  });
});

describe('need screens on wide windows', () => {
  it('splits a capped wide screen into two panes and puts rooms two across', () => {
    // Right pane of that split (~564px) fits two 230px room cards with an 8px gap.
    expect(gridColumns((WIDE_CONTENT_MAX - 32 - 20) / 2, 230, 8, 3)).toBe(2);
  });
});

describe('FORM_CONTENT_MAX', () => {
  it('caps the two-column behaviour form between a reading column and full wide content', () => {
    expect(FORM_CONTENT_MAX).toBeGreaterThan(NARROW_CONTENT_MAX);
    expect(FORM_CONTENT_MAX).toBeLessThanOrEqual(WIDE_CONTENT_MAX);
  });
});

describe('DETAILS_SIDE_PANE_WIDTH', () => {
  it('leaves the logs at least a reading column’s worth of room once Behavior Details splits', () => {
    expect(DETAILS_SIDE_PANE_WIDTH).toBeLessThan(WIDE_CONTENT_MAX / 2);
  });
});

describe('splitIntoColumns', () => {
  it('fills columns top to bottom in reading order, as even as possible', () => {
    expect(splitIntoColumns([1, 2, 3, 4, 5], 2)).toEqual([
      [1, 2, 3],
      [4, 5],
    ]);
    expect(splitIntoColumns([1, 2, 3, 4], 3)).toEqual([[1, 2], [3], [4]]);
    expect(splitIntoColumns([1], 3)).toEqual([[1]]);
    expect(splitIntoColumns([], 2)).toEqual([]);
  });
});

describe('floatingCardInsets (REC-92)', () => {
  it('keeps the phone toast between the screen edges', () => {
    expect(floatingCardInsets(10)).toEqual({ left: 10, right: 10 });
  });
  it('clears a phone rail on either side (REC-106)', () => {
    expect(floatingCardInsets(10, 60)).toEqual({ left: 70, right: 10 });
    expect(floatingCardInsets(10, 60, 'right')).toEqual({ left: 10, right: 70 });
  });
  it('clears the side nav on wide windows so the card centres over the page', () => {
    expect(floatingCardInsets(10, 232)).toEqual({ left: 242, right: 10 });
    expect(floatingCardInsets(12, 68)).toEqual({ left: 80, right: 12 });
    expect(floatingCardInsets(8)).toEqual({ left: 8, right: 8 });
  });
  it('caps floating cards and bars at a compact width', () => {
    expect(WIDE_TOAST_MAX).toBeLessThan(NARROW_CONTENT_MAX);
    expect(WIDE_BAR_MAX).toBe(WIDE_DIALOG_MAX);
  });
});

describe('timeRowInPane', () => {
  it('puts the time row in the left column only when that column can hold it', () => {
    expect(timeRowInPane(true, 0)).toBe(true);
    expect(timeRowInPane(true, 860)).toBe(true);
    expect(timeRowInPane(true, 859)).toBe(false);
    expect(timeRowInPane(false, 1100)).toBe(false);
  });
});
