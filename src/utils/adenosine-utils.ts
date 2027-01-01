import type { BehaviorEntry } from '../types/behavior';
import type { NeedConfig } from '../types/need';
import { getBehaviorRefill } from './need-utils';

const MS_PER_HOUR = 60 * 60 * 1000;

/**
 * How buildup moves. 'curve' follows Process S of the two-process model of sleep: it rises more
 * slowly the longer you're awake (levelling off) and sleep clears it fast at first, then slower.
 * 'linear' is a straight count: +1h per hour awake, minus `clearPerHour` per hour asleep.
 */
export type AdenosineModel = 'curve' | 'linear';

/**
 * Adenosine (sleep pressure), counted in hours of buildup. Real adenosine is a concentration (nM)
 * nobody can measure at home, so hours awake stand in for it.
 */
export interface AdenosineSettings {
  enabled: boolean;
  model: AdenosineModel;
  /** Buildup where the bar is full and red. */
  maxHours: number;
  /**
   * Hours of buildup one hour of sleep clears (2 = 8h of sleep clears 16h). On the curve it sets the
   * rested line instead: where `maxHours / clearPerHour` hours of sleep takes a full day's buildup.
   */
  clearPerHour: number;
  /** How far back sleeps are read. The first one starts at a full day's buildup. */
  lookbackDays: number;
  /** Count sleeps shorter than NAP_MAX_HOURS too. */
  countNaps: boolean;
  /** Use the wearable's time asleep instead of the whole log (time in bed). */
  useAsleepTime: boolean;
}

export const DEFAULT_ADENOSINE_SETTINGS: AdenosineSettings = {
  enabled: true,
  model: 'curve',
  maxHours: 16,
  clearPerHour: 2,
  lookbackDays: 7,
  countNaps: true,
  useAsleepTime: true,
};

export const ADENOSINE_MAX_HOURS_CHOICES: readonly number[] = [12, 14, 16, 18, 20];
export const ADENOSINE_CLEAR_CHOICES: readonly number[] = [1.5, 2, 2.5, 3];
/** A sleep shorter than this is a nap. */
export const NAP_MAX_HOURS = 3;
export const ADENOSINE_LOOKBACK_CHOICES: ReadonlyArray<{ days: number; label: string; title: string }> = [
  { days: 7, label: '7d', title: 'Last 7 days' },
  { days: 30, label: '1mo', title: 'Last month' },
  { days: 90, label: '3mo', title: 'Last 3 months' },
  { days: 180, label: '6mo', title: 'Last 6 months' },
  { days: 365, label: '1y', title: 'Last year' },
];
/**
 * The most time awake counted between two logged sleeps. A longer stretch (most likely sleep that didn't get
 * logged) adds just this much to what had built up.
 */
export const MAX_AWAKE_GAP_HOURS = 48;
/** Share of the max where the bar turns amber. */
export const ADENOSINE_AMBER_RATIO = 0.75;

export interface AdenosineSleep {
  start: number;
  end: number;
  /** Hours asleep that clear buildup (time asleep from a wearable, else the log's length). */
  asleepHours: number;
  behaviorId: string;
  logId: string;
  /** Has a wearable's details, so it came from (or was filled in by) a sync. */
  synced?: boolean;
}

export interface AdenosineSleepResult extends AdenosineSleep {
  before: number;
  after: number;
}

export interface AdenosinePoint {
  ts: number;
  hours: number;
  /** First point after an unlogged stretch: the chart draws no solid line to it. */
  afterGap?: boolean;
}

export interface AdenosineState {
  /** Buildup now, in hours. Undefined with no sleep logged in the lookback. */
  hours?: number;
  /** End of the last sleep (when you woke up). */
  wokeAt?: number;
  /** Buildup left over when you woke up. */
  leftover?: number;
  /** When buildup last went over the max and stayed over (through any sleeps too short to bring it down). */
  hitMaxAt?: number;
  /** When it will reach the max if you stay up, if it hasn't yet and ever will. */
  redAt?: number;
  /** Sleep needed to clear it (on the curve: down to the rested line). */
  sleepToClearMs?: number;
  points: AdenosinePoint[];
  /** Newest first. */
  sleeps: AdenosineSleepResult[];
  /** Start of the oldest sleep read in the look-back window. */
  oldestSleepAt?: number;
  /** The latest stretch over MAX_AWAKE_GAP_HOURS with no sleep logged. */
  lastGap?: { from: number; to: number };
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
        ...(log.sleep && { synced: true }),
      });
    }
  }
  return sleeps.sort((a, b) => a.start - b.start);
}

/** Rise time constant of sleep pressure (Process S) in the two-process model of sleep. */
export const PROCESS_S_RISE_HOURS = 18.2;
/** Fall time constant of sleep pressure during sleep in the two-process model. */
export const PROCESS_S_FALL_HOURS = 4.2;
/** Chart step for the curve, so it draws smooth. */
const CURVE_STEP_MS = 20 * 60 * 1000;
/** About how many curve points a chart of the whole look-back gets. */
const CHART_TARGET_POINTS = 600;

/** Curve point spacing for a chart over `days`: fine for a week, coarser for a year so it stays light. */
export function getCurveStepMs(days: number): number {
  return Math.max(CURVE_STEP_MS, (days * 24 * MS_PER_HOUR) / CHART_TARGET_POINTS);
}

type ModelSettings = Pick<AdenosineSettings, 'model' | 'maxHours' | 'clearPerHour'>;

/** Level the curve approaches after very long waking, scaled so 0 -> `maxHours` takes `maxHours` awake. */
export function getCurveCeiling(maxHours: number): number {
  return maxHours / (1 - Math.exp(-maxHours / PROCESS_S_RISE_HOURS));
}

/** On the curve: buildup left after a full night (`maxHours / clearPerHour` asleep) from the max. Below it, you're rested. */
export function getRestedHours(settings: Pick<AdenosineSettings, 'maxHours' | 'clearPerHour'>): number {
  const fullNight = settings.maxHours / settings.clearPerHour;
  return settings.maxHours * Math.exp(-fullNight / PROCESS_S_FALL_HOURS);
}

/** Buildup after `hours` awake, starting from `from`. */
export function riseAwake(from: number, hours: number, settings: ModelSettings): number {
  if (settings.model === 'linear') return from + hours;
  const ceiling = getCurveCeiling(settings.maxHours);
  // Above the ceiling (e.g. after switching models) it can only settle back toward it.
  return ceiling - (ceiling - from) * Math.exp(-hours / PROCESS_S_RISE_HOURS);
}

/** Buildup after `asleepHours` of sleep, starting from `from`. */
export function fallAsleep(from: number, asleepHours: number, settings: ModelSettings): number {
  if (settings.model === 'linear') return Math.max(0, from - asleepHours * settings.clearPerHour);
  return from * Math.exp(-asleepHours / PROCESS_S_FALL_HOURS);
}

/** Hours awake to go from `from` to `target`. Infinity when the curve never gets there. */
export function hoursAwakeTo(from: number, target: number, settings: ModelSettings): number {
  if (target <= from) return 0;
  if (settings.model === 'linear') return target - from;
  const ceiling = getCurveCeiling(settings.maxHours);
  if (target >= ceiling) return Number.POSITIVE_INFINITY;
  return -PROCESS_S_RISE_HOURS * Math.log((ceiling - target) / (ceiling - from));
}

/** Hours of sleep that clear `from`: all of it on the line, down to the rested line on the curve. */
export function hoursOfSleepToClear(from: number, settings: ModelSettings): number {
  if (settings.model === 'linear') return settings.clearPerHour > 0 ? from / settings.clearPerHour : 0;
  const rested = getRestedHours(settings);
  return from > rested ? PROCESS_S_FALL_HOURS * Math.log(from / rested) : 0;
}

/** Buildup over time from sleeps (oldest first): rises while awake, falls while asleep, never below 0. */
export function simulateAdenosine(
  input: readonly AdenosineSleep[],
  settings: ModelSettings & Pick<AdenosineSettings, 'countNaps'>,
  now: number,
  /** Chart points before this are left out (the level still counts them), so long look-backs stay light. */
  pointsFrom = Number.NEGATIVE_INFINITY,
  curveStepMs = CURVE_STEP_MS,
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
    const asleepHours = sleep.asleepHours * share;
    const previous = sleeps[sleeps.length - 1];
    if (previous && sleep.start < previous.end) {
      // The leftover of an overlapping log belongs to the same sleep, not a row of its own.
      previous.asleepHours += asleepHours;
      previous.end = end;
      if (sleep.synced) previous.synced = true;
    } else sleeps.push({ ...sleep, start, end, asleepHours });
    lastEnd = end;
  }
  if (sleeps.length === 0) return { points: [], sleeps: [] };

  const curve = settings.model === 'curve';
  let value = settings.maxHours;
  let cursor = sleeps[0].start;
  const points: AdenosinePoint[] = [{ ts: cursor, hours: value }];
  // Curve segments get in-between points so the chart bends; straight ones need only their ends.
  const addCurvePoints = (from: number, to: number, at: (ts: number) => number) => {
    if (!curve || to < pointsFrom) return;
    for (let ts = Math.max(from, pointsFrom - curveStepMs) + curveStepMs; ts < to; ts += curveStepMs)
      points.push({ ts, hours: at(ts) });
  };
  const results: AdenosineSleepResult[] = [];
  const oldestSleepAt = sleeps[0].start;
  let lastGap: AdenosineState['lastGap'];
  // When buildup last went over the max and hasn't dropped below it since (sleep can leave it above).
  // A count that starts at the max (the oldest sleep) is over it from that start.
  let redSince: number | undefined = cursor;
  const trackAwake = (from: number, start: number, end: number) => {
    if (from >= settings.maxHours) return;
    const toMax = hoursAwakeTo(from, settings.maxHours, settings) * MS_PER_HOUR;
    redSince = start + toMax <= end ? start + toMax : undefined;
  };
  for (const sleep of sleeps) {
    const afterGap = sleep.start - cursor > MAX_AWAKE_GAP_HOURS * MS_PER_HOUR;
    if (afterGap) {
      lastGap = { from: cursor, to: sleep.start };
      cursor = sleep.start - MAX_AWAKE_GAP_HOURS * MS_PER_HOUR;
    }
    const awakeFrom = value;
    trackAwake(awakeFrom, cursor, sleep.start);
    if (!afterGap)
      addCurvePoints(cursor, sleep.start, ts => riseAwake(awakeFrom, (ts - cursor) / MS_PER_HOUR, settings));
    value = riseAwake(value, (sleep.start - cursor) / MS_PER_HOUR, settings);
    points.push({ ts: sleep.start, hours: value, ...(afterGap ? { afterGap } : {}) });
    const before = value;
    const span = sleep.end - sleep.start;
    // Time asleep is spread evenly over the log (time in bed).
    const asleepAt = (ts: number) => (sleep.asleepHours * (ts - sleep.start)) / span;
    addCurvePoints(sleep.start, sleep.end, ts => fallAsleep(before, asleepAt(ts), settings));
    value = fallAsleep(before, sleep.asleepHours, settings);
    if (value < settings.maxHours) redSince = undefined;
    const cleared = sleep.asleepHours * settings.clearPerHour;
    if (!curve && cleared > before && cleared > 0) {
      points.push({ ts: sleep.start + span * (before / cleared), hours: 0 });
    }
    points.push({ ts: sleep.end, hours: value });
    results.push({ ...sleep, before, after: value });
    cursor = sleep.end;
  }
  const wokeAt = cursor;
  const leftover = value;
  // No sleep logged for too long: the level is unknown, but past sleeps still show.
  if (now - cursor > MAX_AWAKE_GAP_HOURS * MS_PER_HOUR) {
    const firstShown = points.findIndex(point => point.ts >= pointsFrom);
    return {
      points: firstShown <= 0 ? points : points.slice(firstShown - 1),
      sleeps: results.reverse(),
      oldestSleepAt,
      lastGap,
    };
  }
  trackAwake(leftover, cursor, now);
  addCurvePoints(cursor, now, ts => riseAwake(leftover, (ts - cursor) / MS_PER_HOUR, settings));
  value = riseAwake(value, (now - cursor) / MS_PER_HOUR, settings);
  if (now > cursor) points.push({ ts: now, hours: value });
  const firstShown = points.findIndex(point => point.ts >= pointsFrom);
  const shownPoints = firstShown <= 0 ? points : points.slice(firstShown - 1);
  const hitMaxAt = value >= settings.maxHours ? (redSince ?? now) : undefined;
  const toMax = hoursAwakeTo(value, settings.maxHours, settings);
  return {
    hours: value,
    wokeAt,
    leftover,
    hitMaxAt,
    redAt: hitMaxAt == null && Number.isFinite(toMax) ? now + toMax * MS_PER_HOUR : undefined,
    sleepToClearMs: hoursOfSleepToClear(value, settings) * MS_PER_HOUR,
    points: shownPoints,
    sleeps: results.reverse(),
    oldestSleepAt,
    lastGap,
  };
}

/** Still up this long after the usual bedtime counts as tonight's late night, not as the next day. */
const LATE_NIGHT_MAX_MS = 6 * MS_PER_HOUR;

/** Next time the clock shows `minuteOfDay`, after `now`. */
function getNextClockTime(minuteOfDay: number, now: number): Date {
  const next = new Date(now);
  next.setHours(Math.floor(minuteOfDay / 60), minuteOfDay % 60, 0, 0);
  if (next.getTime() <= now) next.setDate(next.getDate() + 1);
  return next;
}

/** The usual bedtime that has just gone by while you're still up. Undefined before it, or once the next day is on. */
export function getMissedBedtime(wokeAt: number, bedtimeMinute: number, now: number): number | undefined {
  const bedtime = getNextClockTime(bedtimeMinute, now);
  const last = bedtime.setDate(bedtime.getDate() - 1);
  return wokeAt < last && now - last < LATE_NIGHT_MAX_MS ? last : undefined;
}

/**
 * Buildup at the usual bedtime (`bedtimeMinute` of the day) if you stay up until then. Undefined with no level now,
 * or when bedtime has just gone by and you're still up: the number now is tonight's.
 */
export function getTonightBuildup(
  state: Pick<AdenosineState, 'hours' | 'wokeAt'>,
  bedtimeMinute: number,
  settings: ModelSettings,
  now: number,
): { at: number; hours: number } | undefined {
  if (state.hours == null || state.wokeAt == null) return undefined;
  if (getMissedBedtime(state.wokeAt, bedtimeMinute, now) != null) return undefined;
  const at = getNextClockTime(bedtimeMinute, now).getTime();
  return { at, hours: riseAwake(state.hours, (at - now) / MS_PER_HOUR, settings) };
}

/** "17.5h", "8h", "0h". */
export function formatAdenosineHours(hours: number): string {
  const rounded = Math.round(hours * 2) / 2;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}h`;
}

/** Sleep pressure after `awakeHours` awake from fully rested, on the research curve. */
export function getResearchBuildup(awakeHours: number, maxHours: number): number {
  return riseAwake(0, awakeHours, { model: 'curve', maxHours, clearPerHour: 2 });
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

/** What the look-back read, e.g. "Read 84 sleeps since 12 Sep. ... No sleep logged 29 Sep – 3 Oct: counted as 48h awake." */
export function describeAdenosineData(
  state: Pick<AdenosineState, 'sleeps' | 'oldestSleepAt' | 'lastGap'>,
  formatDate: (ts: number) => string,
): string {
  if (state.oldestSleepAt == null) return 'No sleep logged in this window.';
  const read = `Read ${state.sleeps.length} sleep${state.sleeps.length === 1 ? '' : 's'} since ${formatDate(state.oldestSleepAt)}.`;
  const counting = `${read} Counting from the oldest one (starts at the max).`;
  if (!state.lastGap) return counting;
  return `${counting} No sleep logged ${formatDate(state.lastGap.from)} – ${formatDate(state.lastGap.to)}: counted as ${MAX_AWAKE_GAP_HOURS}h awake.`;
}

/** "Oct 3". */
export function formatShortDate(ts: number): string {
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** "3h 20m ago", or with the day once it's over 12h back: "Sun 11:40 PM · 2d 3h ago". */
export function formatRedSince(
  ts: number,
  now: number,
  formatClock: (ts: number) => string,
  formatLength: (ms: number) => string,
): string {
  const ago = `${formatLength(Math.max(60_000, now - ts))} ago`;
  return now - ts < 12 * MS_PER_HOUR ? ago : `${formatSleepDay(ts)} ${formatClock(ts)} · ${ago}`;
}

/** Where the chart's x axis starts: the window start, or later when the data (first logged sleep) begins after it. */
export function getChartStart(windowStart: number, firstPointAt?: number): number {
  return firstPointAt == null ? windowStart : Math.max(windowStart, firstPointAt);
}
