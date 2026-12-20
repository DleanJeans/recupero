import { getNextRankLabel, getRank, getRankColor, isTopRank, RANK_COLORS } from '../src/utils/rank-utils';

describe('rank-utils', () => {
  it('maps one rank per level from F', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map(getRank)).toEqual(['F', 'E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS']);
  });

  it('adds one + per level above SSS+', () => {
    expect(getRank(9)).toBe('SSS+');
    expect(getRank(10)).toBe('SSS++');
    expect(getRank(12)).toBe('SSS++++');
    expect(getRankColor(12)).toBe(RANK_COLORS['SSS+']);
    expect(isTopRank(12)).toBe(true);
    expect(isTopRank(8)).toBe(false);
  });

  it('clamps bad input to F', () => {
    expect(getRank(-3)).toBe('F');
    expect(getRank(Number.NaN)).toBe('F');
  });

  it('gives every rank a color', () => {
    expect(getRankColor(4)).toBe(RANK_COLORS.B);
  });
});

describe('getNextRankLabel', () => {
  it('names the next rank until SSS+', () => {
    expect(getNextRankLabel(2)).toBe('C');
    expect(getNextRankLabel(8)).toBe('SSS+');
    expect(getNextRankLabel(9)).toBe('next level');
  });
});
