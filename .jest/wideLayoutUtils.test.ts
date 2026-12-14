import {
  chunk,
  DETAILS_SIDE_PANE_WIDTH,
  FORM_CONTENT_MAX,
  gridColumns,
  isTwoPane,
  NARROW_CONTENT_MAX,
  orderTimeline,
  TWO_PANE_MIN,
  WIDE_CONTENT_MAX,
  WIDE_DIALOG_MAX,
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

describe('isTwoPane', () => {
  it('splits only from 900px', () => {
    expect(isTwoPane(899)).toBe(false);
    expect(isTwoPane(900)).toBe(true);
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
    // A sidebar window: content capped at WIDE_CONTENT_MAX minus padding.
    expect(isTwoPane(WIDE_CONTENT_MAX - 32)).toBe(true);
    // Right pane of that split (~564px) fits two 230px room cards with an 8px gap.
    expect(gridColumns((WIDE_CONTENT_MAX - 32 - 20) / 2, 230, 8, 3)).toBe(2);
    // A narrow window keeps one column.
    expect(isTwoPane(700)).toBe(false);
  });
});

describe('FORM_CONTENT_MAX', () => {
  it('caps the two-column behaviour form between a reading column and full wide content', () => {
    expect(FORM_CONTENT_MAX).toBeGreaterThan(NARROW_CONTENT_MAX);
    expect(FORM_CONTENT_MAX).toBeLessThanOrEqual(WIDE_CONTENT_MAX);
    // Both columns fit side by side at the cap.
    expect(isTwoPane(FORM_CONTENT_MAX - 32)).toBe(true);
  });
});

describe('DETAILS_SIDE_PANE_WIDTH', () => {
  it('leaves the logs at least a reading column’s worth of room once Behavior Details splits', () => {
    // The narrowest split width still gives the log list over 500px for one-line rows.
    expect(TWO_PANE_MIN - DETAILS_SIDE_PANE_WIDTH).toBeGreaterThan(500);
    expect(DETAILS_SIDE_PANE_WIDTH).toBeLessThan(WIDE_CONTENT_MAX / 2);
  });
});
