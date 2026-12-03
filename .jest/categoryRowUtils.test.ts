import { fitCategoryRow } from '../src/utils/category-row-utils';

const widths = { all: 60, more: 40, a: 50, b: 50, c: 50, d: 50 };

describe('fitCategoryRow', () => {
  it('waits for every width', () => {
    expect(fitCategoryRow({ ids: ['a', 'z'], widths, rowWidth: 400, selectedId: null, alwaysShowMore: false })).toBe(
      null,
    );
  });

  it('shows everything without a more chip when it all fits', () => {
    expect(fitCategoryRow({ ids: ['a', 'b'], widths, rowWidth: 400, selectedId: null, alwaysShowMore: false })).toEqual(
      { visibleIds: ['a', 'b'], showMore: false },
    );
  });

  it('reserves room for the more chip when chips are left over', () => {
    // 60 + 4 chips = 60 + 4*57 = 288 > 250, so reserve 47 for more: 203 fits a, b (174).
    expect(
      fitCategoryRow({ ids: ['a', 'b', 'c', 'd'], widths, rowWidth: 250, selectedId: null, alwaysShowMore: false }),
    ).toEqual({ visibleIds: ['a', 'b'], showMore: true });
  });

  it('keeps the more chip when something only shows expanded', () => {
    expect(fitCategoryRow({ ids: ['a'], widths, rowWidth: 400, selectedId: null, alwaysShowMore: true })).toEqual({
      visibleIds: ['a'],
      showMore: true,
    });
  });

  it('swaps a hidden selected chip into the last slot', () => {
    expect(
      fitCategoryRow({ ids: ['a', 'b', 'c', 'd'], widths, rowWidth: 250, selectedId: 'd', alwaysShowMore: false }),
    ).toEqual({ visibleIds: ['a', 'd'], showMore: true });
  });
});
