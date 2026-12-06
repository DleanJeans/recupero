import type { BehaviorEntry } from '../types/behavior';
import type { NeedConfig } from '../types/need';
import { getBehaviorRefill } from './need-utils';

const MS_PER_HOUR = 60 * 60 * 1000;

/**
 * Adenosine (sleep pressure), counted in hours of buildup: +1h per hour awake, minus
 * `clearPerHour` hours per hour asleep. Real adenosine is a concentration (nM) nobody can
 * measure at home, so hours stand in for it. It keeps counting past `maxHours`.
 */
export interface AdenosineSettings {
  enabled: boolean;
  /** Buildup where the bar is full and red. */
  maxHours: number;
  /** Hours of buildup one hour of sleep clears (2 = 8h of sleep clears 16h). */
  clearPerHour: number;
  /** Count sleeps shorter than NAP_MAX_HOURS too. */
  countNaps: boolean;
  /** Use the wearable's time asleep instead of the whole log (time in bed). */
  useAsleepTime: boolean;
}

export const DEFAULT_ADENOSINE_SETTINGS: AdenosineSettings = {
  enabled: true,
  maxHours: 16,
  clearPerHour: 2,
  countNaps: true,
  useAsleepTime: true,
};

export const ADENOSINE_MAX_HOURS_CHOICES: readonly number[] = [12, 14, 16, 18, 20];
export const ADENOSINE_CLEAR_CHOICES: readonly number[] = [1.5, 2, 2.5, 3];
/** A sleep shorter than this is a nap. */
export const NAP_MAX_HOURS = 3;
/** How far back sleeps are read. The first one starts at a full day's buildup. */
export const ADENOSINE_LOOKBACK_MS = 7 * 24 * MS_PER_HOUR;
/** Share of the max where the bar turns amber. */
export const ADENOSINE_AMBER_RATIO = 0.75;

export interface AdenosineSleep {
  start: number;
  end: number;
  /** Hours asleep that clear buildup (time asleep from a wearable, else the log's length). */
  asleepHours: number;
  behaviorId: string;
  logId: string;
}

export interface AdenosineSleepResult extends AdenosineSleep {
  before: number;
  after: number;
}

export interface AdenosinePoint {
  ts: number;
  hours: number;
}

export interface AdenosineState {
  /** Buildup now, in hours. Undefined with no sleep logged in the lookback. */
  hours?: number;
  /** End of the last sleep (when you woke up). */
  wokeAt?: number;
  /** Buildup left over when you woke up. */
  leftover?: number;
  /** When buildup reached the max since waking, if it has. */
  hitMaxAt?: number;
  /** Sleep needed to clear all of it. */
  sleepToClearMs?: number;
  points: AdenosinePoint[];
  /** Newest first. */
  sleeps: AdenosineSleepResult[];
}

export type AdenosineTone = 'good' | 'low' | 'craving';

export function getAdenosineTone(hours: number, maxHours: number): AdenosineTone {
  if (hours >= maxHours) return 'craving';
  if (hours >= maxHours * ADENOSINE_AMBER_RATIO) return 'low';
  return 'good';
}

/** Logs of behaviours that refill Brain Energy by duration (sleep, naps), from `since`. */
export function getAdenosineSleeps(
  behaviors: BehaviorEntry[],
  energy: Pick<NeedConfig, 'refills' | 'categoryRefills'>,
  since: number,
  useAsleepTime: boolean,
): AdenosineSleep[] {
  const sleeps: AdenosineSleep[] = [];
  for (const behavior of behaviors) {
    if (getBehaviorRefill(energy, behavior)?.mode !== 'duration') continue;
    for (const log of behavior.logs) {
      if (log.endTimestamp == null || log.endTimestamp <= log.timestamp || log.endTimestamp < since) continue;
      const lengthHours = (log.endTimestamp - log.timestamp) / MS_PER_HOUR;
      const asleep = useAsleepTime && log.sleep?.asleepMinutes != null ? log.sleep.asleepMinutes / 60 : lengthHours;
      sleeps.push({
        start: log.timestamp,
        end: log.endTimestamp,
        asleepHours: Math.min(asleep, lengthHours),
        behaviorId: behavior.id,
        logId: log.id,
      });
    }
  }
  return sleeps.sort((a, b) => a.start - b.start);
}

/** Buildup over time from sleeps (oldest first): rises while awake, falls while asleep, never below 0. */
export function simulateAdenosine(
  input: readonly AdenosineSleep[],
  settings: Pick<AdenosineSettings, 'maxHours' | 'clearPerHour' | 'countNaps'>,
  now: number,
): AdenosineState {
  // Overlapping logs (a manual log and a Fitbit one for the same night) count once.
  const sleeps: AdenosineSleep[] = [];
  let lastEnd = Number.NEGATIVE_INFINITY;
  for (const sleep of input) {
    if (sleep.start >= now) continue;
    if (!settings.countNaps && sleep.end - sleep.start < NAP_MAX_HOURS * MS_PER_HOUR) continue;
    const start = Math.max(sleep.start, lastEnd);
    const end = Math.min(sleep.end, now);
    if (end <= start) continue;
    const share = (end - start) / (sleep.end - sleep.start);
    sleeps.push({ ...sleep, start, end, asleepHours: sleep.asleepHours * share });
    lastEnd = end;
  }
  if (sleeps.length === 0) return { points: [], sleeps: [] };

  let value = settings.maxHours;
  let cursor = sleeps[0].start;
  const points: AdenosinePoint[] = [{ ts: cursor, hours: value }];
  const results: AdenosineSleepResult[] = [];
  for (const sleep of sleeps) {
    value += (sleep.start - cursor) / MS_PER_HOUR;
    points.push({ ts: sleep.start, hours: value });
    const before = value;
    const cleared = sleep.asleepHours * settings.clearPerHour;
    value = Math.max(0, before - cleared);
    if (cleared > before && cleared > 0) {
      points.push({ ts: sleep.start + (sleep.end - sleep.start) * (before / cleared), hours: 0 });
    }
    points.push({ ts: sleep.end, hours: value });
    results.push({ ...sleep, before, after: value });
    cursor = sleep.end;
  }
  const wokeAt = cursor;
  const leftover = value;
  value += (now - cursor) / MS_PER_HOUR;
  if (now > cursor) points.push({ ts: now, hours: value });
  const hitMaxAt =
    value >= settings.maxHours ? wokeAt + Math.max(0, settings.maxHours - leftover) * MS_PER_HOUR : undefined;
  return {
    hours: value,
    wokeAt,
    leftover,
    hitMaxAt,
    sleepToClearMs: settings.clearPerHour > 0 ? (value / settings.clearPerHour) * MS_PER_HOUR : undefined,
    points,
    sleeps: results.reverse(),
  };
}

/** "17.5h", "8h", "0h". */
export function formatAdenosineHours(hours: number): string {
  const rounded = Math.round(hours * 2) / 2;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}h`;
}

/** Rise time constant of sleep pressure (Process S) in the two-process model of sleep. */
export const PROCESS_S_RISE_HOURS = 18.2;

/**
 * Sleep pressure after `awakeHours` awake from fully rested, on the research curve (it slows down
 * the longer you're awake), scaled so it matches the straight-line count at `maxHours`.
 */
export function getResearchBuildup(awakeHours: number, maxHours: number): number {
  const scale = maxHours / (1 - Math.exp(-maxHours / PROCESS_S_RISE_HOURS));
  return scale * (1 - Math.exp(-awakeHours / PROCESS_S_RISE_HOURS));
}

/** Short weekday of a sleep, e.g. "Fri". */
export function formatSleepDay(ts: number): string {
  return new Date(ts).toLocaleDateString('en-US', { weekday: 'short' });
}

/** Midnight starting each day that `from`..`to` touches, the day of `from` included. */
export function getDayStarts(from: number, to: number): number[] {
  const midnights: number[] = [];
  const day = new Date(from);
  day.setHours(0, 0, 0, 0);
  while (day.getTime() < to) {
    midnights.push(day.getTime());
    day.setDate(day.getDate() + 1);
  }
  return midnights;
}
