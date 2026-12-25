import type { BehaviorEntry } from '../src/types/behavior';
import type { MoodLog } from '../src/types/cue';
import {
  type DayFlag,
  getCheckInLevelValue,
  getDayFlags,
  getDayPart,
  getMoodDayParts,
  getMoodDays,
  getMoodDetail,
  getMoodFactors,
  getMoodLevel,
  getMoodMonthBefore,
  getMoodNames,
  getMoodPeriod,
  getMoodWeekDates,
  getSleepHoursByDate,
  groupMoodCheckIns,
  sortMoodsByLevel,
} from '../src/utils/mood-utils';

const at = (day: number, hour = 12, minute = 0) => new Date(2026, 10, day, hour, minute).getTime();
const log = (ts: number, mood: string, note?: string): MoodLog => ({ id: `${mood}${ts}`, mood, ts, note });
const behavior = (id: string, logs: Array<{ ts: number; cues?: string[] }>, extra = {}) =>
  ({
    id,
    name: id,
    type: 'desirable',
    lastTimestamp: null,
    metadata: {},
    cooldownMinutes: 0,
    logs: logs.map((item, index) => ({ id: `${id}${index}`, timestamp: item.ts, cues: item.cues })),
    ...extra,
  }) as unknown as BehaviorEntry;

describe('mood heights', () => {
  it('uses the built-in height, then the changed one, and the middle for unknown moods', () => {
    expect(getMoodLevel('great', {})).toBe(5);
    expect(getMoodLevel('great', { great: 4 })).toBe(4);
    expect(getMoodLevel('custom-id', {})).toBe(3);
    expect(getCheckInLevelValue({ moods: ['good', 'tired'] }, {})).toBe(3);
  });

  it('sorts moods best first and keeps the order of equal ones', () => {
    const options = ['low', 'good', 'calm', 'great'].map(id => ({ id, emoji: '', label: id }));
    expect(sortMoodsByLevel(options, { calm: 4 }).map(option => option.id)).toEqual(['great', 'good', 'calm', 'low']);
  });
});

describe('mood check-ins and days', () => {
  it('groups moods picked together, with their note, oldest first', () => {
    const groups = groupMoodCheckIns([log(at(3), 'low'), log(at(2), 'good', 'Walked'), log(at(2), 'tired')]);
    expect(groups.map(group => group.moods)).toEqual([['good', 'tired'], ['low']]);
    expect(groups[0]).toMatchObject({ note: 'Walked', ts: at(2), key: `good${at(2)}` });
    expect(groups[0].ids).toHaveLength(2);
  });

  it('averages a day, counting check-ins and not single moods', () => {
    const groups = groupMoodCheckIns([log(at(2, 9), 'great'), log(at(2, 20), 'good'), log(at(2, 20), 'tired')]);
    expect(getMoodDays(groups, {}, 0).get('2026-11-02')?.value).toBe(4);
  });

  it('puts a log after midnight on the day before when the day ends later', () => {
    const groups = groupMoodCheckIns([log(at(3, 1), 'okay')]);
    expect([...getMoodDays(groups, {}, 4).keys()]).toEqual(['2026-11-02']);
  });

  it('names moods, also deleted ones', () => {
    expect(getMoodNames(['good', 'x', 'gone'], [{ id: 'x', emoji: '😌', label: 'Calm' }])).toBe(
      'Good + Calm + Deleted mood',
    );
  });
});

describe('mood periods', () => {
  it('goes back week by week', () => {
    expect(getMoodWeekDates('2026-12-25', 0)[0]).toBe('2026-12-19');
    expect(getMoodWeekDates('2026-12-25', 1)).toEqual(expect.arrayContaining(['2026-12-12', '2026-12-18']));
    expect(getMoodPeriod('week', '2026-12-25', 1, '2026-12-12')).toEqual({
      title: 'Dec 12 to Dec 18',
      hasEarlier: false,
    });
  });

  it('goes back month by month across a year', () => {
    const month = getMoodMonthBefore('2026-01-15', 1);
    expect(month).toMatchObject({ year: 2025, month: 11, lead: 1 });
    expect(month.dates).toHaveLength(31);
    expect(getMoodMonthBefore('2026-03-31', 1).dates.at(-1)).toBe('2026-02-28');
    expect(getMoodPeriod('month', '2026-01-15', 0, '2025-12-31')).toEqual({ title: 'January 2026', hasEarlier: true });
    expect(getMoodPeriod('year', '2026-01-15', 0, '2025-12-31')).toEqual({ title: '2026', hasEarlier: true });
    expect(getMoodPeriod('year', '2026-01-15', 0, undefined).hasEarlier).toBe(false);
  });
});

describe('what goes with better days', () => {
  const date = (day: number) => `2026-11-${String(day).padStart(2, '0')}`;
  const days = (values: number[]) => new Map(values.map((value, index) => [date(index + 1), { value }]));
  const flag = (dates: string[], isKnown = (_date: string) => true): DayFlag => ({
    id: 'walk',
    icon: '🚶',
    label: 'Walk',
    dates: new Set(dates),
    isKnown,
  });
  // Days 1-5 had it and were good, days 6-10 didn't
  const ten = days([5, 4, 5, 4, 5, 3, 2, 3, 2, 3]);
  const firstFive = [1, 2, 3, 4, 5].map(date);

  it('compares days with it against days without', () => {
    const [factor] = getMoodFactors(ten, [flag(firstFive)], date(20));
    expect(factor.withAverage).toBeCloseTo(4.6);
    expect(factor.withoutAverage).toBeCloseTo(2.6);
    expect(factor.diff).toBeCloseTo(2);
    expect([factor.withDays, factor.withoutDays]).toEqual([5, 5]);
  });

  it('needs five days of each, and leaves out days it knows nothing about', () => {
    expect(getMoodFactors(ten, [flag(firstFive.slice(1))], date(20))).toEqual([]);
    expect(getMoodFactors(ten, [flag(firstFive, day => day !== date(10))], date(20))).toEqual([]);
  });

  it('leaves today out and drops differences too small to matter', () => {
    expect(getMoodFactors(ten, [flag(firstFive)], date(10))).toEqual([]);
    expect(getMoodFactors(days([3, 3, 3, 3, 3, 3, 3, 3, 3, 3]), [flag(firstFive)], date(20))).toEqual([]);
  });

  it('puts the best first and keeps six', () => {
    const flags = Array.from({ length: 8 }, (_, index) => ({ ...flag(firstFive), id: `f${index}` }));
    const worse = { ...flag([6, 7, 8, 9, 10].map(date)), id: 'worse' };
    expect(getMoodFactors(ten, [worse, ...flags.slice(0, 2)], date(20)).at(-1)?.id).toBe('worse');
    expect(getMoodFactors(ten, flags, date(20))).toHaveLength(6);
  });

  it('reads behaviours, sleep, sunlight and people', () => {
    const contact = (day: number, kind: string) => ({
      id: `${day}`,
      personId: 'p',
      ts: at(day),
      kind,
      source: 'manual',
    });
    const walk = behavior(
      'walk',
      [2, 3, 4, 5, 6, 6].map(day => ({ ts: at(day) })),
    );
    const flags = getDayFlags({
      behaviors: [
        walk,
        behavior(
          'sleep',
          walk.logs.map(item => ({ ts: item.timestamp })),
        ),
        behavior('rare', [{ ts: at(2) }]),
      ],
      skipBehaviorIds: new Set(['sleep']),
      sleepHours: new Map([
        ['2026-11-02', 7.5],
        ['2026-11-03', 5],
      ]),
      sunMinutes: { '2026-11-02': 45, '2026-11-03': 10 },
      sunGoalMinutes: 30,
      contacts: [contact(4, 'in-person'), contact(5, 'message')] as never,
      dayCutoffHour: 0,
      from: '2026-11-01',
    });
    expect(flags.map(item => item.id)).toEqual(['sleep', 'sunlight', 'people', 'behavior:walk']);
    expect(flags.map(item => [...item.dates].length)).toEqual([1, 1, 1, 5]);
    // Nothing is known about a night without a sleep log, or the days before the first walk
    expect(flags[0].isKnown('2026-11-04')).toBe(false);
    expect(flags[1].isKnown('2026-11-04')).toBe(false);
    expect(flags[3].isKnown('2026-11-01')).toBe(false);
  });

  it('counts sleep on the day you woke up', () => {
    const sleep = { start: at(2, 23), end: at(3, 7), asleepHours: 7, behaviorId: 's', logId: 'l' };
    const nap = { ...sleep, start: at(3, 14), end: at(3, 15), asleepHours: 1 };
    expect([...getSleepHoursByDate([sleep, nap], 0)]).toEqual([['2026-11-03', 8]]);
  });
});

describe('mood patterns', () => {
  it('splits the day into four parts, with the small hours as night', () => {
    expect([2, 5, 12, 17, 21].map(hour => getDayPart(at(2, hour)).id)).toEqual([
      'night',
      'morning',
      'afternoon',
      'evening',
      'night',
    ]);
  });

  it('averages each part over 30 days only', () => {
    const groups = groupMoodCheckIns([
      log(at(2, 9), 'great'),
      log(at(3, 9), 'okay'),
      log(new Date(2026, 8, 1, 9).getTime(), 'low'),
    ]);
    const parts = getMoodDayParts(groups, {}, at(10));
    expect(parts.map(item => item.value)).toEqual([4, undefined, undefined, undefined]);
  });

  it('says when a mood shows up and what was logged because of it', () => {
    const groups = groupMoodCheckIns([
      log(at(2, 18), 'low'),
      log(at(3, 19), 'low'),
      log(at(4, 9), 'low'),
      log(at(4, 10), 'good'),
    ]);
    const walk = behavior('walk', [
      { ts: at(2, 19), cues: ['mood:low'] },
      { ts: at(3, 20), cues: ['mood:good'] },
    ]);
    const detail = getMoodDetail('low', groups, [behavior('other', []), walk], at(10));
    expect(detail).toMatchObject({ count: 3, mostlyWhen: 'in the evening' });
    expect(detail.behaviors).toEqual([{ behavior: walk, count: 1 }]);
    expect(getMoodDetail('good', groups.slice(0, 1), [], at(10)).mostlyWhen).toBeUndefined();
  });
});
