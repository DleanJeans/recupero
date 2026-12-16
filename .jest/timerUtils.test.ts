import type { BehaviorEntry } from '../src/types/behavior';
import {
  canShowAllSubNames,
  formatLevelEta,
  getDayStripHourLabels,
  getDayStripSegments,
  getOperationalDayStart,
  getRecentDailyAverageMs,
  getTimerLayout,
  getTimerLevelProgress,
  getTodayTimedLogs,
  getTotalLogDurationMs,
  resolveTimerStartFromSeconds,
  resolveTimerSubId,
  shouldLogTimerSegment,
} from '../src/utils/timer-utils';
import { cumulativeXpForLevel, xpRequiredForLevel } from '../src/utils/xp-utils';

describe('getTimerLevelProgress', () => {
  it('splits the ring into earlier XP and this session', () => {
    const lv7 = cumulativeXpForLevel(7);
    const size = xpRequiredForLevel(7); // 340
    const progress = getTimerLevelProgress(lv7 + 280, 24.6);
    expect(progress.level).toBe(7);
    expect(progress.before).toBeCloseTo(280 / size);
    expect(progress.now).toBeCloseTo(304.6 / size);
    expect(progress.minutesToNext).toBe(36);
  });

  it('restarts from empty once the session crosses a level', () => {
    const lv8 = cumulativeXpForLevel(8);
    const progress = getTimerLevelProgress(lv8 - 10, 30);
    expect(progress.level).toBe(8);
    expect(progress.before).toBe(0);
    expect(progress.xpInLevel).toBeCloseTo(20);
  });
});

describe('formatLevelEta', () => {
  it('formats minutes and hours', () => {
    expect(formatLevelEta(35)).toBe('35m');
    expect(formatLevelEta(125)).toBe('2h 05m');
    expect(formatLevelEta(-3)).toBe('0m');
  });
});

describe('shouldLogTimerSegment', () => {
  it('skips accidental taps', () => {
    expect(shouldLogTimerSegment(0, 2_000)).toBe(false);
    expect(shouldLogTimerSegment(0, 5_000)).toBe(true);
  });
});

describe('getTodayTimedLogs', () => {
  it('keeps today timed logs, newest first', () => {
    const now = new Date(2026, 10, 12, 15, 0).getTime();
    const at = (h: number, m = 0, d = 12) => new Date(2026, 10, d, h, m).getTime();
    const behavior = {
      logs: [
        { id: 'a', timestamp: at(8), endTimestamp: at(8, 22) },
        { id: 'b', timestamp: at(11, 40), endTimestamp: at(11, 58) },
        { id: 'c', timestamp: at(9) },
        { id: 'd', timestamp: at(20, 0, 11), endTimestamp: at(20, 30, 11) },
      ],
    } as unknown as BehaviorEntry;
    const logs = getTodayTimedLogs(behavior, now, 0);
    expect(logs.map(log => log.id)).toEqual(['b', 'a']);
    expect(getTotalLogDurationMs(logs)).toBe(40 * 60_000);
  });
});

describe('resolveTimerStartFromSeconds', () => {
  it('matches resolveTimerStart for the same time of day', () => {
    const start = new Date(2026, 11, 12, 6, 50).getTime();
    const now = new Date(2026, 11, 12, 7, 10).getTime();
    expect(resolveTimerStartFromSeconds(start, 6 * 3600 + 30 * 60, now)).toBe(new Date(2026, 11, 12, 6, 30).getTime());
  });
  it('moves a time later than now to the day before', () => {
    const start = new Date(2026, 11, 12, 6, 50).getTime();
    const now = new Date(2026, 11, 12, 7, 10).getTime();
    expect(resolveTimerStartFromSeconds(start, 23 * 3600, now)).toBe(new Date(2026, 11, 11, 23, 0).getTime());
  });
});

describe('wide timer helpers', () => {
  const dayStart = new Date(2026, 11, 14, 4, 0, 0, 0).getTime();
  const hour = 60 * 60 * 1000;

  it('picks a layout by orientation and content width', () => {
    // Portrait: one column, the phone layout or the wide-window column beside the rail
    expect(getTimerLayout(false, false, 400)).toBe('phone');
    expect(getTimerLayout(true, false, 1400)).toBe('narrow');
    // Landscape: never one column; three from 1000px of content
    expect(getTimerLayout(true, true, 1000)).toBe('wide');
    expect(getTimerLayout(true, true, 999)).toBe('medium');
    expect(getTimerLayout(true, true, 400)).toBe('medium');
    expect(getTimerLayout(false, true, 500)).toBe('medium');
  });

  it('finds the operational day start', () => {
    expect(getOperationalDayStart(dayStart + 3 * hour, 4)).toBe(dayStart);
    expect(getOperationalDayStart(dayStart - hour, 4)).toBe(dayStart - 24 * hour);
  });

  it('places sessions on the day strip, clipped to the day', () => {
    const logs = [
      { id: 'a', timestamp: dayStart + 6 * hour, endTimestamp: dayStart + 12 * hour },
      { id: 'b', timestamp: dayStart - hour, endTimestamp: dayStart + hour },
    ] as BehaviorEntry['logs'];
    const segments = getDayStripSegments(logs, dayStart, { start: dayStart + 18 * hour, end: dayStart + 30 * hour });
    expect(segments).toEqual([
      { key: 'a', left: 0.25, width: 0.25, current: false },
      { key: 'b', left: 0, width: 1 / 24, current: false },
      { key: 'current', left: 0.75, width: 0.25, current: true },
    ]);
  });

  it('averages the 7 days before today, counting empty days', () => {
    const behavior = {
      logs: [
        { id: 'y', timestamp: dayStart - 20 * hour, endTimestamp: dayStart - 13 * hour },
        { id: 't', timestamp: dayStart + hour, endTimestamp: dayStart + 5 * hour },
        { id: 'old', timestamp: dayStart - 9 * 24 * hour, endTimestamp: dayStart - 8 * 24 * hour },
      ],
    } as unknown as BehaviorEntry;
    expect(getRecentDailyAverageMs(behavior, dayStart + 6 * hour, 4)).toBe(hour);
  });
});

describe('day strip hour labels', () => {
  it('labels every 6 hours from the cutoff', () => {
    expect(getDayStripHourLabels(4)).toEqual(['4a', '10a', '4p', '10p', '4a']);
    expect(getDayStripHourLabels(0)).toEqual(['12a', '6a', '12p', '6p', '12a']);
  });
});

describe('resolveTimerSubId', () => {
  const behavior = {
    subBehaviors: [
      { id: 'a', name: 'A', xp: true },
      { id: 'b', name: 'B', xp: true },
    ],
    logs: [],
  } as unknown as BehaviorEntry;

  it('keeps a picked sub the behaviour still has', () => {
    expect(resolveTimerSubId(behavior, 'b')).toBe('b');
  });

  it('falls back to the default sub for none or a removed one', () => {
    expect(resolveTimerSubId(behavior, undefined)).toBe('a');
    expect(resolveTimerSubId(behavior, 'gone')).toBe('a');
  });

  it('is undefined without subs', () => {
    expect(resolveTimerSubId({ logs: [] } as unknown as BehaviorEntry, 'a')).toBeUndefined();
  });
});

describe('canShowAllSubNames', () => {
  it('shows all names only when the full row fits', () => {
    expect(canShowAllSubNames(380, 380)).toBe(true);
    expect(canShowAllSubNames(381, 380)).toBe(false);
  });

  it('waits for both measurements', () => {
    expect(canShowAllSubNames(0, 380)).toBe(false);
    expect(canShowAllSubNames(300, 0)).toBe(false);
  });
});
