import { getStatsLayout, STATS_RANGE_GAP, STATS_SIDE_INSET } from '../src/utils/stats-layout-utils';

describe('stats layout', () => {
  it('leaves a gap between the date row and the range selector', () => {
    expect(STATS_RANGE_GAP).toBeGreaterThan(0);
  });

  it('insets the range selector like the 16px date row', () => {
    expect(STATS_SIDE_INSET).toBe(16);
  });

  it('keeps full-width rows in portrait and in narrow landscape windows', () => {
    expect(getStatsLayout(false, 1100)).toBe('stacked');
    expect(getStatsLayout(true, 639)).toBe('stacked');
  });

  it('puts the date and range on one row, then in the header, as the content gets wider', () => {
    expect(getStatsLayout(true, 640)).toBe('toolbar');
    expect(getStatsLayout(true, 899)).toBe('toolbar');
    expect(getStatsLayout(true, 900)).toBe('header');
  });

  it('starts from the header layout in landscape before the width is measured', () => {
    expect(getStatsLayout(true, 0)).toBe('header');
    expect(getStatsLayout(false, 0)).toBe('stacked');
  });
});
