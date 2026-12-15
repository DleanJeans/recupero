import { getBehaviorTimers } from '../src/utils/timer-utils';

const session = (id: string | undefined, start?: number, pausedAt?: number) => ({
  lockedBehaviorId: id,
  startTimestamp: start,
  stopTimestamp: undefined,
  pausedAt,
});

describe('getBehaviorTimers', () => {
  it('returns the open running timer', () => {
    const result = getBehaviorTimers({ ...session('a', 100), subId: 's1' }, [], 'a');
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ isCurrent: true, startTimestamp: 100, subId: 's1' });
  });
  it('includes a paused timer and parked ones for the behavior only', () => {
    const result = getBehaviorTimers(session('a', undefined, 50), [session('a', 5), session('b', 6)], 'a');
    expect(result.map(t => t.isCurrent)).toEqual([true, false]);
  });
  it('ignores a behavior merely picked, other behaviors and idle timers', () => {
    expect(getBehaviorTimers(session('a'), [], 'a')).toEqual([]);
    expect(getBehaviorTimers(session('b', 1), [], 'a')).toEqual([]);
  });
});
