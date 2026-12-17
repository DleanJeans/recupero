import { cumulativeXpForLevel, getLevelXpNumbers, xpRequiredForLevel } from '../src/utils/xp-utils';

describe('getLevelXpNumbers', () => {
  it('shows whole numbers for fractional XP', () => {
    const { current, required } = getLevelXpNumbers(cumulativeXpForLevel(2) + 15.600000000000008);
    expect(current).toBe(15);
    expect(required).toBe(xpRequiredForLevel(2));
  });

  it('never reads full before the level is reached', () => {
    const { current, required } = getLevelXpNumbers(cumulativeXpForLevel(2) + xpRequiredForLevel(2) - 0.1);
    expect(current).toBeLessThan(required);
  });
});
