import { STATS_RANGE_GAP, STATS_SIDE_INSET } from '../src/utils/stats-layout-utils';

describe('stats layout', () => {
  it('leaves a gap between the date row and the range selector', () => {
    expect(STATS_RANGE_GAP).toBeGreaterThan(0);
  });

  it('insets the range selector like the 16px date row', () => {
    expect(STATS_SIDE_INSET).toBe(16);
  });
});
