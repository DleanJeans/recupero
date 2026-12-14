import { fitChipCount, orderCueRefs, stablePinnedFirst } from '../src/utils/cue-row-utils';

describe('orderCueRefs', () => {
  it('puts picked first, then most used, then original order', () => {
    expect(orderCueRefs(['a', 'b', 'c', 'd'], ['c'], { b: 1, d: 5 })).toEqual(['c', 'd', 'b', 'a']);
  });
});

describe('fitChipCount', () => {
  const widths = { a: 50, b: 50, c: 50 };
  it('fits all without a more chip', () => {
    expect(fitChipCount({ ids: ['a', 'b', 'c'], widths, rowWidth: 170, moreWidth: 40, gap: 6 })).toBe(3);
  });
  it('reserves the more chip when some are left over', () => {
    expect(fitChipCount({ ids: ['a', 'b', 'c'], widths, rowWidth: 160, moreWidth: 40, gap: 6 })).toBe(2);
  });
  it('always reserves it when asked', () => {
    expect(
      fitChipCount({ ids: ['a', 'b', 'c'], widths, rowWidth: 170, moreWidth: 40, gap: 6, alwaysShowMore: true }),
    ).toBe(2);
  });
  it('waits for widths', () => {
    expect(fitChipCount({ ids: ['a', 'x'], widths, rowWidth: 170, moreWidth: 40, gap: 6 })).toBeNull();
  });
});

describe('stablePinnedFirst', () => {
  it('moves pinned refs to the front and keeps the rest in order', () => {
    expect(stablePinnedFirst(['a', 'b', 'c', 'd'], ['c', 'a'])).toEqual(['a', 'c', 'b', 'd']);
  });
});
