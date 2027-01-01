import { getCardBarColumns } from '../src/utils/card-bar-utils';

describe('getCardBarColumns', () => {
  it('halves the 22dp side gaps for a rank, one identity icon and short counts', () => {
    expect(getCardBarColumns({ rank: 'F', xpText: '0/25', targetText: '0/1', identityCount: 1 })).toEqual({
      labelWidth: 29,
      valueWidth: 31,
    });
  });

  it('keeps room for the Today label and for two icons', () => {
    expect(getCardBarColumns({ rank: 'F', targetText: '0/1', identityCount: 0 }).labelWidth).toBe(40);
    expect(getCardBarColumns({ rank: 'F', targetText: '0/1', identityCount: 3 }).labelWidth).toBe(41);
  });

  it('widens for long ranks and long values', () => {
    const columns = getCardBarColumns({ rank: 'SSS+', xpText: '1200 XP', identityCount: 0 });
    expect(columns.labelWidth).toBe(49);
    expect(columns.valueWidth).toBe(46);
  });
});
