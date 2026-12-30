import type { LogEntry } from '../src/types/behavior';
import { getDayLineLabels, groupLogsByRecency } from '../src/utils/behavior-utils';

const log = (id: string, ...at: [number, number, number, number]): LogEntry => ({
  id,
  timestamp: new Date(...at).getTime(),
});

describe('getDayLineLabels', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 0, 8, 12));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('dates the first log of each day, but not today or yesterday', () => {
    const logs = [
      log('today', 2027, 0, 8, 9),
      log('yesterday', 2027, 0, 7, 9),
      log('mon-late', 2027, 0, 4, 18),
      log('mon-early', 2027, 0, 4, 9),
      log('last-year', 2026, 11, 27, 9),
    ];
    expect([...getDayLineLabels(groupLogsByRecency(logs))]).toEqual([
      ['mon-late', 'Mon, Jan 4'],
      ['last-year', 'Sun, Dec 27, 2026'],
    ]);
  });

  it('goes by the day a log ended', () => {
    const night = { ...log('night', 2027, 0, 3, 23), endTimestamp: new Date(2027, 0, 4, 7).getTime() };
    expect(getDayLineLabels(groupLogsByRecency([night])).get('night')).toBe('Mon, Jan 4');
  });
});
