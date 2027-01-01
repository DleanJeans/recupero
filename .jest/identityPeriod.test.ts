import type { IdentityVote } from '../src/types/identity';
import { getPeriodStrength } from '../src/utils/identity-period-utils';
import { getRank } from '../src/utils/rank-utils';

const vote = (day: number, hour = 12, month = 0, year = 2027): IdentityVote => ({
  id: `${year}-${month}-${day}-${hour}`,
  behaviorId: 'walk',
  timestamp: new Date(year, month, day, hour).getTime(),
});

const daysBefore = (count: number) => Array.from({ length: count }, (_, age) => vote(10 - age));

describe('getPeriodStrength', () => {
  it('leaves all time to the total ranks', () => {
    expect(getPeriodStrength([vote(10)], 'all', '2027-01-10', 0)).toBeNull();
  });

  it('counts the days with a vote among the last 7, and only their votes', () => {
    const votes = [vote(10, 13), vote(10, 9), vote(8), vote(4), vote(3)];
    const strength = getPeriodStrength(votes, 'week', '2027-01-10', 0);
    expect(strength).toMatchObject({ days: 3, of: 7, percent: 43 });
    expect(strength?.votes).toHaveLength(4);
    expect(strength?.bars).toEqual([1, 0, 0, 0, 1, 0, 1]);
  });

  it('follows the day cutoff', () => {
    // 3 AM with a 4 AM cutoff is still the day before
    const strength = getPeriodStrength([vote(11, 3), vote(4, 3)], 'week', '2027-01-10', 4);
    expect(strength).toMatchObject({ days: 1 });
  });

  it('gives a rank for the share of days', () => {
    const rankAt = (count: number) => getRank(getPeriodStrength(daysBefore(count), 'week', '2027-01-10', 0)!.level);
    expect([0, 1, 4, 6, 7].map(rankAt)).toEqual(['F', 'E', 'B', 'SS', 'SSS+']);
  });

  it('gives 100% only when no day was missed', () => {
    const year = Array.from({ length: 364 }, (_, age) => vote(10 - age));
    expect(getPeriodStrength(year, 'year', '2027-01-10', 0)).toMatchObject({ days: 364, percent: 99 });
  });

  it('splits a month into 10 bars and a year into 12', () => {
    expect(getPeriodStrength(daysBefore(3), 'month', '2027-01-10', 0)?.bars).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 1]);
    expect(getPeriodStrength([], 'year', '2027-01-10', 0)?.bars).toHaveLength(12);
  });
});
