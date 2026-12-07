import { formatCompactNumber } from '../src/utils/number-utils';

describe('formatCompactNumber', () => {
  it('rounds to whole numbers from 100 up', () => {
    expect(formatCompactNumber(181.28)).toBe('181');
    expect(formatCompactNumber(2351.62)).toBe('2352');
  });
  it('keeps at most one decimal below 100', () => {
    expect(formatCompactNumber(6.38)).toBe('6.4');
    expect(formatCompactNumber(23.54)).toBe('23.5');
    expect(formatCompactNumber(0)).toBe('0');
    expect(formatCompactNumber(Number.NaN)).toBe('0');
  });
});
