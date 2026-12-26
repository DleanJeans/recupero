import {
  formatLookback,
  getRulerTicks,
  LOOKBACK_RULER_WIDTH,
  lookbackToOffset,
  offsetToLookback,
} from '../src/utils/lookback-ruler-utils';

describe('look-back ruler', () => {
  it('spans 3 days to a year', () => {
    expect(lookbackToOffset(3)).toBe(0);
    expect(lookbackToOffset(365)).toBeCloseTo(LOOKBACK_RULER_WIDTH);
    expect(offsetToLookback(-50)).toBe(3);
    expect(offsetToLookback(5000)).toBe(365);
  });
  it('round-trips every whole day', () => {
    for (let days = 3; days <= 365; days++) expect(offsetToLookback(lookbackToOffset(days))).toBe(days);
  });
  it('labels the major ticks', () => {
    const labels = getRulerTicks()
      .map(tick => tick.label)
      .filter(Boolean);
    expect(labels).toEqual(['3d', '7d', '14d', '1mo', '2mo', '3mo', '6mo', '1y']);
  });
  it('formats days, months and a year', () => {
    expect(formatLookback(12)).toBe('12 days');
    expect(formatLookback(90)).toBe('3 months');
    expect(formatLookback(105)).toBe('105 days');
    expect(formatLookback(91)).toBe('91 days');
    expect(formatLookback(364)).toBe('364 days');
    expect(formatLookback(365)).toBe('1 year');
  });
});
