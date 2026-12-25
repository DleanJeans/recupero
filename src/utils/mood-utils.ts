import type { BehaviorEntry } from '../types/behavior';
import type { BuiltInMoodId, CueOption, MoodId, MoodLevel, MoodLevels, MoodLog } from '../types/cue';
import type { PersonContact } from '../types/person';
import type { AdenosineSleep } from './adenosine-utils';
import { Colors } from './colors';
import { getMoodOptions, moodCueRef } from './cue-utils';
import { addDaysToDateString, getDayStartTimestamp, MS_PER_DAY, toDateString } from './date-utils';

export const MOOD_LEVELS: readonly MoodLevel[] = [1, 2, 3, 4, 5];

const LEVEL_NAMES: Record<MoodLevel, string> = { 1: 'Low', 2: 'Rough', 3: 'Okay', 4: 'Good', 5: 'Great' };
const LEVEL_EMOJI: Record<MoodLevel, string> = { 1: '😔', 2: '😣', 3: '😐', 4: '🙂', 5: '😄' };

export const DEFAULT_MOOD_LEVELS: Record<BuiltInMoodId, MoodLevel> = {
  great: 5,
  good: 4,
  okay: 3,
  stressed: 2,
  tired: 2,
  low: 1,
};
/** Moods the user added before heights existed sit in the middle until they are moved. */
const UNSET_LEVEL: MoodLevel = 3;

export function getMoodLevel(mood: MoodId, levels: MoodLevels): MoodLevel {
  return levels[mood] ?? DEFAULT_MOOD_LEVELS[mood as BuiltInMoodId] ?? UNSET_LEVEL;
}

/** The nearest of the five heights to an average. */
export function roundMoodLevel(value: number): MoodLevel {
  return Math.max(1, Math.min(5, Math.round(value))) as MoodLevel;
}

export const getMoodLevelName = (value: number): string => LEVEL_NAMES[roundMoodLevel(value)];
export const getMoodLevelEmoji = (value: number): string => LEVEL_EMOJI[roundMoodLevel(value)];
export const getMoodLevelColor = (value: number): string => Colors.moodLevel[roundMoodLevel(value) - 1];

/** Moods from the highest to the lowest; equal heights keep their order. */
export function sortMoodsByLevel(options: readonly CueOption[], levels: MoodLevels): CueOption[] {
  return [...options].sort((a, b) => getMoodLevel(b.id, levels) - getMoodLevel(a.id, levels));
}

/** Moods logged together (one time) with their shared note. */
export interface MoodCheckIn {
  /** The first log's id. */
  key: string;
  ids: string[];
  moods: MoodId[];
  ts: number;
  note?: string;
}

/** Mood logs as check-ins, oldest first. */
export function groupMoodCheckIns(moodLogs: readonly MoodLog[]): MoodCheckIn[] {
  const byTime = new Map<number, MoodCheckIn>();
  for (const log of moodLogs) {
    const group = byTime.get(log.ts);
    if (!group) {
      byTime.set(log.ts, { key: log.id, ids: [log.id], moods: [log.mood], ts: log.ts, note: log.note });
      continue;
    }
    group.ids.push(log.id);
    if (!group.moods.includes(log.mood)) group.moods.push(log.mood);
    if (log.note && log.note !== group.note) group.note = group.note ? `${group.note}\n${log.note}` : log.note;
  }
  return [...byTime.values()].sort((a, b) => a.ts - b.ts);
}

const average = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;

/** Height of one check-in: the average of the moods picked together. */
export function getCheckInLevelValue(checkIn: Pick<MoodCheckIn, 'moods'>, levels: MoodLevels): number {
  return average(checkIn.moods.map(mood => getMoodLevel(mood, levels)));
}

export interface MoodDay {
  date: string;
  /** Average height of the day's check-ins. */
  value: number;
  /** Oldest first. */
  checkIns: MoodCheckIn[];
}

/** Days with at least one mood, by date. */
export function getMoodDays(
  checkIns: readonly MoodCheckIn[],
  levels: MoodLevels,
  dayCutoffHour: number,
): Map<string, MoodDay> {
  const days = new Map<string, MoodDay>();
  for (const checkIn of checkIns) {
    const date = toDateString(new Date(checkIn.ts), dayCutoffHour);
    const day = days.get(date);
    if (day) day.checkIns.push(checkIn);
    else days.set(date, { date, value: 0, checkIns: [checkIn] });
  }
  for (const day of days.values()) day.value = average(day.checkIns.map(item => getCheckInLevelValue(item, levels)));
  return days;
}

/** "Good + Tired" */
export function getMoodNames(moods: readonly MoodId[], customMoods: readonly CueOption[]): string {
  const options = getMoodOptions(customMoods);
  return moods.map(mood => options.find(option => option.id === mood)?.label ?? 'Deleted mood').join(' + ');
}

// ── Week, month and year ──

export type MoodView = 'week' | 'month' | 'year';

/** Seven days ending `offset` weeks before today, oldest first. */
export function getMoodWeekDates(today: string, offset: number): string[] {
  return Array.from({ length: 7 }, (_, index) => addDaysToDateString(today, index - 6 - offset * 7));
}

/** How far into its day a time is, 0 to 1. */
export function getDayFraction(ts: number, date: string, dayCutoffHour: number): number {
  return Math.max(0, Math.min(1, (ts - getDayStartTimestamp(date, dayCutoffHour)) / MS_PER_DAY));
}

const pad = (value: number) => String(value).padStart(2, '0');

export interface MoodMonth {
  year: number;
  /** 0 to 11 */
  month: number;
  dates: string[];
  /** Weekday of the 1st, 0 = Sunday, like the app's other calendars. */
  lead: number;
}

export function getMoodMonth(year: number, month: number): MoodMonth {
  const first = new Date(year, month, 1);
  const y = first.getFullYear();
  const m = first.getMonth();
  const count = new Date(y, m + 1, 0).getDate();
  return {
    year: y,
    month: m,
    lead: first.getDay(),
    dates: Array.from({ length: count }, (_, index) => `${y}-${pad(m + 1)}-${pad(index + 1)}`),
  };
}

/** The month `offset` months before today's. */
export function getMoodMonthBefore(today: string, offset: number): MoodMonth {
  const [year, month] = today.split('-').map(Number);
  return getMoodMonth(year, month - 1 - offset);
}

/** Title of the shown period and whether there are moods before it. */
export function getMoodPeriod(
  view: MoodView,
  today: string,
  offset: number,
  firstDate: string | undefined,
): { title: string; hasEarlier: boolean } {
  const short = (date: string) => {
    const [y, m, d] = date.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };
  if (view === 'week') {
    const dates = getMoodWeekDates(today, offset);
    return {
      title: offset === 0 ? 'Last 7 days' : `${short(dates[0])} to ${short(dates[6])}`,
      hasEarlier: firstDate != null && firstDate < dates[0],
    };
  }
  if (view === 'month') {
    const { year, month, dates } = getMoodMonthBefore(today, offset);
    return {
      title: new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      hasEarlier: firstDate != null && firstDate < dates[0],
    };
  }
  const year = Number(today.slice(0, 4)) - offset;
  return { title: String(year), hasEarlier: firstDate != null && firstDate < `${year}-01-01` };
}

// ── What goes with better days ──

export const FACTOR_DAYS = 90;
/** Days needed both with and without something before it is compared. */
export const FACTOR_MIN_DAYS = 5;
const FACTOR_LIMIT = 6;
/** Smaller differences are shown as nothing. */
const FACTOR_MIN_DIFF = 0.1;
export const GOOD_SLEEP_HOURS = 7;

/** Something a day had or didn't have. */
export interface DayFlag {
  id: string;
  /** Emoji; unused when `behavior` is set. */
  icon: string;
  behavior?: BehaviorEntry;
  label: string;
  /** Days that had it. */
  dates: ReadonlySet<string>;
  /** Whether a day can be told to have had it or not (e.g. no sleep was logged that night). */
  isKnown: (date: string) => boolean;
}

export interface MoodFactor {
  id: string;
  icon: string;
  behavior?: BehaviorEntry;
  label: string;
  dates: ReadonlySet<string>;
  /** Average height of the days with it, minus the days without. */
  diff: number;
  withAverage: number;
  withoutAverage: number;
  withDays: number;
  withoutDays: number;
}

/** Hours asleep per day, on the day you woke up. */
export function getSleepHoursByDate(sleeps: readonly AdenosineSleep[], dayCutoffHour: number): Map<string, number> {
  const hours = new Map<string, number>();
  for (const sleep of sleeps) {
    const date = toDateString(new Date(sleep.end), dayCutoffHour);
    hours.set(date, (hours.get(date) ?? 0) + sleep.asleepHours);
  }
  return hours;
}

interface DayFlagSource {
  behaviors: readonly BehaviorEntry[];
  /** Behaviours left out, e.g. sleep, which has its own row. */
  skipBehaviorIds: ReadonlySet<string>;
  sleepHours: ReadonlyMap<string, number>;
  sunMinutes: Readonly<Record<string, number>>;
  sunGoalMinutes: number;
  contacts: readonly PersonContact[];
  dayCutoffHour: number;
  /** First date read. */
  from: string;
}

/** Everything the days since `from` can be compared by. */
export function getDayFlags(source: DayFlagSource): DayFlag[] {
  const { sleepHours, sunMinutes, sunGoalMinutes, contacts, dayCutoffHour, from } = source;
  const since = getDayStartTimestamp(from, dayCutoffHour);
  const flags: DayFlag[] = [
    {
      id: 'sleep',
      icon: '😴',
      label: `Slept ${GOOD_SLEEP_HOURS} h+`,
      dates: new Set([...sleepHours].filter(([, hours]) => hours >= GOOD_SLEEP_HOURS).map(([date]) => date)),
      isKnown: date => sleepHours.has(date),
    },
    {
      id: 'sunlight',
      icon: '☀️',
      label: `${sunGoalMinutes} min of sun`,
      dates: new Set(Object.keys(sunMinutes).filter(date => sunMinutes[date] >= sunGoalMinutes)),
      isKnown: date => sunMinutes[date] != null,
    },
  ];

  const met = contacts.filter(contact => contact.kind === 'in-person');
  if (met.length > 0) {
    const first = toDateString(new Date(Math.min(...met.map(contact => contact.ts))), dayCutoffHour);
    flags.push({
      id: 'people',
      icon: '🧑‍🤝‍🧑',
      label: 'Saw people',
      dates: new Set(met.map(contact => toDateString(new Date(contact.ts), dayCutoffHour))),
      isKnown: date => date >= first,
    });
  }

  for (const behavior of source.behaviors) {
    if (source.skipBehaviorIds.has(behavior.id)) continue;
    const dates = new Set<string>();
    let firstTs = Number.POSITIVE_INFINITY;
    for (const log of behavior.logs) {
      // Ingredients of a cooked meal weren't eaten that day
      if (log.batchBehaviorId) continue;
      firstTs = Math.min(firstTs, log.timestamp);
      if (log.timestamp >= since) dates.add(toDateString(new Date(log.timestamp), dayCutoffHour));
    }
    if (dates.size < FACTOR_MIN_DAYS) continue;
    // Days before you started it don't count as days without it
    const first = toDateString(new Date(firstTs), dayCutoffHour);
    flags.push({
      id: `behavior:${behavior.id}`,
      icon: '',
      behavior,
      label: behavior.name,
      dates,
      isKnown: date => date >= first,
    });
  }
  return flags;
}

/**
 * Compares days that had something with days that didn't, over the FACTOR_DAYS before today (today isn't over yet).
 * Keeps the clearest ones: the difference against how much days vary anyway, so a few lucky days don't rank first.
 * Best first.
 */
export function getMoodFactors(
  days: ReadonlyMap<string, Pick<MoodDay, 'value'>>,
  flags: readonly DayFlag[],
  today: string,
): MoodFactor[] {
  const from = addDaysToDateString(today, -FACTOR_DAYS);
  const inRange = [...days].filter(([date]) => date >= from && date < today);
  const factors: Array<MoodFactor & { score: number }> = [];
  for (const flag of flags) {
    const known = inRange.filter(([date]) => flag.isKnown(date));
    const withIt = known.filter(([date]) => flag.dates.has(date)).map(([, day]) => day.value);
    const without = known.filter(([date]) => !flag.dates.has(date)).map(([, day]) => day.value);
    if (withIt.length < FACTOR_MIN_DAYS || without.length < FACTOR_MIN_DAYS) continue;
    const withAverage = average(withIt);
    const withoutAverage = average(without);
    const diff = withAverage - withoutAverage;
    if (Math.abs(diff) < FACTOR_MIN_DIFF) continue;
    const spread = (values: number[], mean: number) => values.reduce((sum, value) => sum + (value - mean) ** 2, 0);
    const variance =
      (spread(withIt, withAverage) + spread(without, withoutAverage)) / (withIt.length + without.length - 2);
    const error = Math.sqrt(Math.max(variance, 0.05) * (1 / withIt.length + 1 / without.length));
    factors.push({
      id: flag.id,
      icon: flag.icon,
      behavior: flag.behavior,
      label: flag.label,
      dates: flag.dates,
      diff,
      withAverage,
      withoutAverage,
      withDays: withIt.length,
      withoutDays: without.length,
      score: Math.abs(diff) / error,
    });
  }
  return factors
    .sort((a, b) => b.score - a.score)
    .slice(0, FACTOR_LIMIT)
    .sort((a, b) => b.diff - a.diff)
    .map(({ score: _score, ...factor }) => factor);
}

/** "+0.6" or "−0.4" */
export function formatMoodDiff(diff: number): string {
  return `${diff < 0 ? '−' : '+'}${Math.abs(diff).toFixed(1)}`;
}

// ── Time of day, and one mood ──

export const PATTERN_DAYS = 30;

const DAY_PARTS = [
  { id: 'morning', label: 'Morning', when: 'in the morning', from: 5, to: 12 },
  { id: 'afternoon', label: 'Afternoon', when: 'in the afternoon', from: 12, to: 17 },
  { id: 'evening', label: 'Evening', when: 'in the evening', from: 17, to: 21 },
  { id: 'night', label: 'Night', when: 'at night', from: 21, to: 29 },
] as const;

export type DayPart = (typeof DAY_PARTS)[number];

export function getDayPart(ts: number): DayPart {
  const hour = new Date(ts).getHours();
  const shifted = hour < 5 ? hour + 24 : hour;
  return DAY_PARTS.find(part => shifted >= part.from && shifted < part.to) ?? DAY_PARTS[0];
}

const isRecent = (ts: number, now: number) => ts >= now - PATTERN_DAYS * MS_PER_DAY;

/** Average height per part of the day over the last PATTERN_DAYS. */
export function getMoodDayParts(
  checkIns: readonly MoodCheckIn[],
  levels: MoodLevels,
  now: number,
): Array<{ part: DayPart; value?: number }> {
  const recent = checkIns.filter(checkIn => isRecent(checkIn.ts, now));
  return DAY_PARTS.map(part => {
    const values = recent.filter(item => getDayPart(item.ts) === part).map(item => getCheckInLevelValue(item, levels));
    return { part, value: values.length > 0 ? average(values) : undefined };
  });
}

export interface MoodDetail {
  count: number;
  /** "in the evening": the part of the day it was logged most. */
  mostlyWhen?: string;
  /** Behaviours logged with this mood as their cue, most often first. */
  behaviors: Array<{ behavior: BehaviorEntry; count: number }>;
}

/** When one mood shows up and what was logged because of it, over the last PATTERN_DAYS. */
export function getMoodDetail(
  mood: MoodId,
  checkIns: readonly MoodCheckIn[],
  behaviors: readonly BehaviorEntry[],
  now: number,
): MoodDetail {
  const logged = checkIns.filter(checkIn => isRecent(checkIn.ts, now) && checkIn.moods.includes(mood));
  const parts = DAY_PARTS.map(part => ({
    part,
    count: logged.filter(checkIn => getDayPart(checkIn.ts) === part).length,
  })).sort((a, b) => b.count - a.count);
  const ref = moodCueRef(mood);
  return {
    count: logged.length,
    // A tie says nothing about when it shows up
    mostlyWhen: parts[0].count > parts[1].count ? parts[0].part.when : undefined,
    behaviors: behaviors
      .map(behavior => ({
        behavior,
        count: behavior.logs.filter(log => isRecent(log.timestamp, now) && log.cues?.includes(ref)).length,
      }))
      .filter(item => item.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 4),
  };
}
