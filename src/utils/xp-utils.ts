import type { BehaviorEntry, LogEntry, XpDecayUnit } from '../types/behavior';
import { MS_PER_DAY, operationalDayDiff } from './date-utils';
import {
  getLogDurationMinutes,
  getLogDurationMs,
  getLogEndTimestamp,
  getLogStartTimestamp,
  LEGACY_LOG_XP,
} from './log-utils';
import { getLogWakeMultiplier, getWakeIndex, getWakeIndexVersion } from './wake-bonus-utils';

export const XP_PER_LOG = LEGACY_LOG_XP;
/** Version of the XP decay rules. Bump it when a change makes XP saved before it (away snapshots) not comparable.
 *  2 (REC-70): each missed period loses every log of the oldest day with logs, not one log.
 *  3 (REC-70): those days start when you wake from the Sleep log, else at the day cut-off. */
export const XP_DECAY_RULE = 3;
const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_MINUTE = 60 * 1000;
const behaviorXpCache = new WeakMap<LogEntry[], { version: number; xp: number }>();
const chronologicalLogsCache = new WeakMap<LogEntry[], LogEntry[]>();

/** Convert a `xpDecay.unit` + `every` to a day count. */
export function decayEveryInDays(every: number, unit: XpDecayUnit): number {
  if (unit === 'hours') return every / 24;
  if (unit === 'days') return every;
  if (unit === 'weeks') return every * 7;
  return every * 30; // months → 30-day approximation
}

/** Length of one decay period in days: hours use `every`; other units use `periodLength` (default 1) of that unit. */
export function getDecayPeriodDays(decay: NonNullable<BehaviorEntry['xpDecay']>): number {
  if (decay.unit === 'hours') return decayEveryInDays(decay.every, 'hours');
  return decayEveryInDays(decay.periodLength ?? 1, decay.unit);
}

type Decay = NonNullable<BehaviorEntry['xpDecay']>;

/** True when a period is judged by logged hours instead of log count (never for elapsed-hours decay). */
export function isDurationDecay(decay: BehaviorEntry['xpDecay']): boolean {
  return decay?.countBy === 'duration' && decay.unit !== 'hours';
}

/** What a log adds to its period's total: 1 per log, or its hours in duration mode. */
function logPeriodValue(log: LogEntry, decay: Decay): number {
  return isDurationDecay(decay) ? getLogDurationMs(log) / MS_PER_HOUR : 1;
}

/** Whether a period's total (logs or hours) reaches the decay target. */
function periodMeetsTarget(value: number, decay: Decay): boolean {
  return value + 1e-9 >= decay.every;
}

function decayEveryInMs(every: number, unit: XpDecayUnit): number {
  if (unit === 'hours') return every * MS_PER_HOUR;
  return decayEveryInDays(every, unit) * MS_PER_DAY;
}

/** True when decay speeds up after the first period with no logs (REC-95). */
export function hasThenDecay(decay: BehaviorEntry['xpDecay']): boolean {
  return !!decay?.thenEvery && decay.thenEvery > 0 && decay.unit !== 'hours' && !isDurationDecay(decay);
}

/** Days lost after `days` days since the last log: one once a whole period has passed, then one per `thenEvery`. */
function thenGapTicks(days: number, decay: Decay): number {
  const period = getDecayPeriodDays(decay);
  if (days < period) return 0;
  return 1 + Math.floor((days - period) / decayEveryInDays(decay.thenEvery as number, decay.thenUnit ?? 'days'));
}

/** Count of the oldest chronological logs lost under `thenEvery` decay. Each gap takes days only from the logs before
 *  it, so ticks left over from a long break never eat later logs. A period that has logs but misses the target still
 *  loses one day. `onLog` reports the lost count once each log is added. */
function walkThenDecay(
  sorted: LogEntry[],
  now: number,
  decay: Decay,
  dayCutoffHour: number,
  onLog?: (index: number, lost: number) => void,
): number {
  const everyDays = getDecayPeriodDays(decay);
  let lost = 0;
  let periodCount = 0;
  const applyGap = (end: number, nextTimestamp: number) => {
    const previous = sorted[end - 1];
    const days =
      operationalDayIndex(nextTimestamp, dayCutoffHour) -
      operationalDayIndex(getLogEndTimestamp(previous), dayCutoffHour);
    const newPeriod =
      decayPeriodIndex(nextTimestamp, everyDays, dayCutoffHour) >
      decayPeriodIndex(getLogStartTimestamp(previous), everyDays, dayCutoffHour);
    let ticks = thenGapTicks(days, decay);
    if (ticks === 0 && newPeriod && !periodMeetsTarget(periodCount, decay)) ticks = 1;
    if (newPeriod) periodCount = 0;
    for (; ticks > 0 && lost < end; ticks--) {
      const day = decayDayIndex(getLogStartTimestamp(sorted[lost]), dayCutoffHour);
      while (lost < end && decayDayIndex(getLogStartTimestamp(sorted[lost]), dayCutoffHour) === day) lost++;
    }
  };
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0) applyGap(i, getLogStartTimestamp(sorted[i]));
    periodCount++;
    onLog?.(i, lost);
  }
  applyGap(sorted.length, now);
  return lost;
}

/** Number of "log equivalents" lost to XP decay across the behavior's lifetime,
 *  computed on read.
 *
 *  Day/week/month settings require `every` logs in each completed period; each
 *  period that misses that threshold loses every log of the oldest day left (REC-70).
 *  Hourly settings lose the oldest day for each elapsed cycle. Returns 0 when the feature is off, no
 *  logs exist, or no decay has accrued. */
export function getDecayLogCount(behavior: BehaviorEntry, now: number = Date.now(), dayCutoffHour = 0): number {
  const { xpDecay, logs } = behavior;
  if (!behavior.xpEnabled) return 0;
  if (!xpDecay) return 0;
  if (logs.length === 0) return 0;

  if (!isValidDecay(xpDecay)) return 0;

  const sorted = getChronologicalLogs(logs);
  const N = sorted.length;

  if (isDurationDecay(xpDecay)) return getFailedPeriodLogs(sorted, now, xpDecay, dayCutoffHour).length;
  if (hasThenDecay(xpDecay)) return walkThenDecay(sorted, now, xpDecay, dayCutoffHour);

  if (xpDecay.unit !== 'hours') {
    const everyDays = getDecayPeriodDays(xpDecay);
    return getLogsInOldestDays(
      getDayEnds(sorted, dayCutoffHour),
      decayForCompletedPeriods(sorted, now, xpDecay, everyDays, dayCutoffHour),
      N - getProtectedLatestPeriodLogCount(sorted, now, xpDecay, everyDays, dayCutoffHour),
    );
  }

  let decayLogCount = 0;
  for (let i = 1; i < N; i++) {
    decayLogCount += decayForGap(
      getLogEndTimestamp(sorted[i - 1]),
      getLogStartTimestamp(sorted[i]),
      xpDecay,
      dayCutoffHour,
    );
  }

  // Final gap: most recent log → now. Caps at N since we can't cancel more logs than exist.
  const finalDecay = decayForGap(getLogEndTimestamp(sorted[N - 1]), now, xpDecay, dayCutoffHour, true);
  return getLogsInOldestDays(
    getDayEnds(sorted, dayCutoffHour),
    decayLogCount + finalDecay,
    N - getProtectedLatestLogCount(sorted, xpDecay, finalDecay, dayCutoffHour),
  );
}

/** Wake-up time (end of the first main sleep) of each operational day, from the wake index's Sleep logs. */
let wakeByDay: { version: number; dayCutoffHour: number; map: Map<number, number> } | undefined;

function getWakeByDay(dayCutoffHour: number): Map<number, number> {
  const version = getWakeIndexVersion();
  if (wakeByDay && wakeByDay.version === version && wakeByDay.dayCutoffHour === dayCutoffHour) return wakeByDay.map;
  const map = new Map<number, number>();
  for (const anchor of getWakeIndex()?.anchors ?? []) {
    if (anchor.kind !== 'sleep') continue;
    const day = operationalDayIndex(anchor.end, dayCutoffHour);
    if (!map.has(day)) map.set(day, anchor.end);
  }
  wakeByDay = { version, dayCutoffHour, map };
  return map;
}

/** The day a log belongs to when decay takes whole days (REC-70): a day starts when you wake from that day's
 *  Sleep log, so a late night still counts as the day before. Days with no Sleep log start at the cut-off. */
export function decayDayIndex(timestamp: number, dayCutoffHour: number): number {
  const day = operationalDayIndex(timestamp, dayCutoffHour);
  const wake = getWakeByDay(dayCutoffHour).get(day);
  return wake !== undefined && timestamp < wake ? day - 1 : day;
}

/** Log counts at the end of each operational day of chronological logs, e.g. [2, 3, 6] for 2, 1 and 3 logs. */
function getDayEnds(sorted: LogEntry[], dayCutoffHour: number): number[] {
  const ends: number[] = [];
  let day: number | undefined;
  for (let i = 0; i < sorted.length; i++) {
    const logDay = decayDayIndex(getLogStartTimestamp(sorted[i]), dayCutoffHour);
    if (day !== undefined && logDay !== day) ends.push(i);
    day = logDay;
  }
  if (sorted.length > 0) ends.push(sorted.length);
  return ends;
}

/** Logs lost to `decays` decay ticks: each tick takes every log of the oldest day left (REC-70). A day that holds
 *  any of the logs past `unprotectedCount` (the protected latest streak) is kept whole. */
function getLogsInOldestDays(dayEnds: number[], decays: number, unprotectedCount: number): number {
  let lost = 0;
  for (let d = 0; d < dayEnds.length && d < decays; d++) {
    if (dayEnds[d] > unprotectedCount) break;
    lost = dayEnds[d];
  }
  return lost;
}

/** Hours-per-period decay: every log of a finished period that missed the hour target is lost together
 *  (a sleep and a nap on the same short day both decay). The current period is never judged yet. */
function getFailedPeriodLogs(sorted: LogEntry[], now: number, decay: Decay, dayCutoffHour: number): LogEntry[] {
  const everyDays = getDecayPeriodDays(decay);
  const currentPeriod = decayPeriodIndex(now, everyDays, dayCutoffHour);
  const periodOf = new Map<LogEntry, number>();
  const totals = new Map<number, number>();
  for (const log of sorted) {
    const period = decayPeriodIndex(getLogStartTimestamp(log), everyDays, dayCutoffHour);
    periodOf.set(log, period);
    totals.set(period, (totals.get(period) ?? 0) + logPeriodValue(log, decay));
  }
  return sorted.filter(log => {
    const period = periodOf.get(log) as number;
    return period < currentPeriod && !periodMeetsTarget(totals.get(period) ?? 0, decay);
  });
}

function isValidDecay(decay: BehaviorEntry['xpDecay']): decay is NonNullable<BehaviorEntry['xpDecay']> {
  return !!decay && Number.isFinite(decay.every) && decay.every > 0;
}

function decayForGap(
  earlierMs: number,
  laterMs: number,
  decay: NonNullable<BehaviorEntry['xpDecay']>,
  dayCutoffHour = 0,
  includeLaterDay = false,
): number {
  if (decay.unit === 'hours') {
    const everyMs = decayEveryInMs(decay.every, decay.unit);
    if (!Number.isFinite(everyMs) || everyMs <= 0) return 0;
    return Math.floor(Math.max(0, laterMs - earlierMs) / everyMs);
  }

  const everyDays = getDecayPeriodDays(decay);
  const diff = operationalDayIndex(laterMs, dayCutoffHour) - operationalDayIndex(earlierMs, dayCutoffHour);
  if (hasThenDecay(decay)) return thenGapTicks(diff, decay);
  const elapsedPeriods = Math.floor(diff / everyDays) - (includeLaterDay ? 0 : 1);
  return Math.max(0, elapsedPeriods);
}

/** XP decay accrued within a single gap (earlier → later), given a behavior's decay config.
 *  Returns 0 when the feature is off, config is invalid, or the gap is too short to accrue decay. */
export function getDecayForGap(
  earlierMs: number,
  laterMs: number,
  decay: BehaviorEntry['xpDecay'],
  dayCutoffHour = 0,
): number {
  if (!isValidDecay(decay)) return 0;
  return decayForGap(earlierMs, laterMs, decay, dayCutoffHour);
}

function getProtectedLatestLogCount(
  sorted: LogEntry[],
  decay: NonNullable<BehaviorEntry['xpDecay']>,
  finalDecay: number,
  dayCutoffHour: number,
): number {
  if (finalDecay > 0) return 0;

  let count = 1;
  for (let i = sorted.length - 1; i > 0; i--) {
    const gapDecay = decayForGap(
      getLogEndTimestamp(sorted[i - 1]),
      getLogStartTimestamp(sorted[i]),
      decay,
      dayCutoffHour,
    );
    if (gapDecay > 0) break;
    count += 1;
  }
  return count;
}

/** Effective log count for a behavior after applying XP decay. Floors at 0.
 *  Returns the raw log count when XP is off (decay is implicitly 0). */
export function getEffectiveLogCount(behavior: BehaviorEntry, now: number = Date.now(), dayCutoffHour = 0): number {
  return Math.max(0, behavior.logs.length - getDecayLogCount(behavior, now, dayCutoffHour));
}

export function getDecayedLogs(behavior: BehaviorEntry, now: number = Date.now(), dayCutoffHour = 0): LogEntry[] {
  const { xpDecay } = behavior;
  if (behavior.xpEnabled && isDurationDecay(xpDecay) && isValidDecay(xpDecay) && behavior.logs.length > 0) {
    return getFailedPeriodLogs(getChronologicalLogs(behavior.logs), now, xpDecay, dayCutoffHour);
  }
  const decayLogCount = getDecayLogCount(behavior, now, dayCutoffHour);
  if (decayLogCount <= 0) return [];
  return getChronologicalLogs(behavior.logs).slice(0, decayLogCount);
}

/** Flat XP per log when the behavior opts out of duration XP, else undefined. */
export function getFlatLogXp(behavior?: Pick<BehaviorEntry, 'flatLogXp'>): number | undefined {
  const flat = behavior?.flatLogXp;
  return flat != null && Number.isFinite(flat) && flat >= 0 ? flat : undefined;
}

type XpBehavior = Pick<BehaviorEntry, 'flatLogXp'> & Partial<Pick<BehaviorEntry, 'id' | 'type' | 'wakeBonusOff'>>;

/** XP of one log before the wake-up bonus: its minutes, or the behavior's flat XP when set. */
export function getBaseLogXp(log: BehaviorEntry['logs'][number], behavior?: Pick<BehaviorEntry, 'flatLogXp'>): number {
  return getFlatLogXp(behavior) ?? getLogDurationMinutes(log);
}

/** XP of one log: its minutes (or the behavior's flat XP), times the wake-up bonus at that time. */
export function getLogXp(log: BehaviorEntry['logs'][number], behavior?: XpBehavior): number {
  const base = getBaseLogXp(log, behavior);
  const multiplier = base > 0 ? getLogWakeMultiplier(log, behavior) : undefined;
  return multiplier == null ? base : Number((base * multiplier).toFixed(1));
}

export function getTimerXp(durationMs: number, behavior?: Pick<BehaviorEntry, 'flatLogXp'>): number {
  const flat = getFlatLogXp(behavior);
  if (flat != null) return durationMs > 0 ? flat : 0;
  return Number((Math.max(0, durationMs) / MS_PER_MINUTE).toFixed(1));
}

export function getBehaviorXp(behavior: BehaviorEntry): number {
  // Flat XP changes the total without changing the logs array, so only the duration total is cached.
  const flat = getFlatLogXp(behavior) != null;
  // The wake-up bonus reads other behaviours' sleep logs, so a cached total is only good for one index version.
  const version = getWakeIndexVersion();
  const cached = flat ? undefined : behaviorXpCache.get(behavior.logs);
  if (cached && cached.version === version) return cached.xp;

  const xp = behavior.logs.reduce((total, log) => total + getLogXp(log, behavior), 0);
  if (!flat) behaviorXpCache.set(behavior.logs, { version, xp });
  return xp;
}

function getChronologicalLogs(logs: LogEntry[]): LogEntry[] {
  if (logs.length < 2) return logs;

  const cached = chronologicalLogsCache.get(logs);
  if (cached) return cached;

  let alreadySorted = true;
  for (let i = 1; i < logs.length; i++) {
    if (getLogStartTimestamp(logs[i - 1]) > getLogStartTimestamp(logs[i])) {
      alreadySorted = false;
      break;
    }
  }

  const chronologicalLogs = alreadySorted
    ? logs
    : [...logs].sort((a, b) => getLogStartTimestamp(a) - getLogStartTimestamp(b));
  chronologicalLogsCache.set(logs, chronologicalLogs);
  return chronologicalLogs;
}

export function getEffectiveXp(behavior: BehaviorEntry, now: number = Date.now(), dayCutoffHour = 0): number {
  const decayXp = behavior.xpEnabled
    ? getDecayedLogs(behavior, now, dayCutoffHour).reduce((total, log) => total + getLogXp(log, behavior), 0)
    : 0;
  return Math.max(0, getBehaviorXp(behavior) - decayXp);
}

export function getHighestEffectiveXp(behavior: BehaviorEntry, now: number = Date.now(), dayCutoffHour = 0): number {
  if (!behavior.xpEnabled || !behavior.xpDecay || behavior.logs.length === 0) {
    return getBehaviorXp(behavior);
  }

  const sorted = getChronologicalLogs(behavior.logs);
  if (isDurationDecay(behavior.xpDecay)) {
    const decay = behavior.xpDecay;
    const everyDays = getDecayPeriodDays(decay);
    let highestXp = getEffectiveXp(behavior, now, dayCutoffHour);
    let keptXp = 0;
    let period = decayPeriodIndex(getLogStartTimestamp(sorted[0]), everyDays, dayCutoffHour);
    let periodXp = 0;
    let periodValue = 0;
    for (const log of sorted) {
      const logPeriod = decayPeriodIndex(getLogStartTimestamp(log), everyDays, dayCutoffHour);
      if (logPeriod !== period) {
        // The finished period keeps its XP only if it reached the hour target.
        if (periodMeetsTarget(periodValue, decay)) keptXp += periodXp;
        period = logPeriod;
        periodXp = 0;
        periodValue = 0;
      }
      periodXp += getLogXp(log, behavior);
      periodValue += logPeriodValue(log, decay);
      highestXp = Math.max(highestXp, keptXp + periodXp);
    }
    return highestXp;
  }
  if (hasThenDecay(behavior.xpDecay)) {
    let highestXp = getEffectiveXp(behavior, now, dayCutoffHour);
    const prefixXp = [0];
    walkThenDecay(sorted, now, behavior.xpDecay, dayCutoffHour, (i, lost) => {
      prefixXp.push(prefixXp[i] + getLogXp(sorted[i], behavior));
      highestXp = Math.max(highestXp, prefixXp[i + 1] - prefixXp[lost]);
    });
    return highestXp;
  }
  if (behavior.xpDecay.unit !== 'hours') {
    let highestXp = getEffectiveXp(behavior, now, dayCutoffHour);
    const everyDays = getDecayPeriodDays(behavior.xpDecay);
    const firstPeriod = decayPeriodIndex(getLogStartTimestamp(sorted[0]), everyDays, dayCutoffHour);
    const prefixXp = [0];
    let currentPeriod = firstPeriod;
    let currentPeriodCount = 0;
    let currentPeriodValue = 0;
    let protectedPreviousCount = 0;
    let failedPeriods = 0;
    const dayEnds: number[] = [];
    let lastDay: number | undefined;

    for (const log of sorted) {
      const day = decayDayIndex(getLogStartTimestamp(log), dayCutoffHour);
      if (lastDay !== undefined && day !== lastDay) dayEnds.push(prefixXp.length - 1);
      lastDay = day;
      const period = decayPeriodIndex(getLogStartTimestamp(log), everyDays, dayCutoffHour);
      if (period !== currentPeriod) {
        const missingPeriods = Math.max(0, period - currentPeriod - 1);
        const met = periodMeetsTarget(currentPeriodValue, behavior.xpDecay);
        failedPeriods += missingPeriods + (met ? 0 : 1);
        protectedPreviousCount = missingPeriods === 0 && met ? currentPeriodCount + protectedPreviousCount : 0;
        currentPeriod = period;
        currentPeriodCount = 0;
        currentPeriodValue = 0;
      }

      currentPeriodCount += 1;
      currentPeriodValue += logPeriodValue(log, behavior.xpDecay);
      prefixXp.push(prefixXp[prefixXp.length - 1] + getLogXp(log, behavior));
      const protectedCount = currentPeriodCount + protectedPreviousCount;
      const logCount = prefixXp.length - 1;
      const decayedCount = getLogsInOldestDays([...dayEnds, logCount], failedPeriods, logCount - protectedCount);
      const effectiveXp = prefixXp[prefixXp.length - 1] - prefixXp[decayedCount];
      highestXp = Math.max(highestXp, effectiveXp);
    }
    return highestXp;
  }

  let highestXp = getEffectiveXp(behavior, now, dayCutoffHour);
  let decayLogCount = 0;
  let protectedLatestLogCount = 1;
  const prefixXp = [0];
  const dayEnds: number[] = [];

  for (let i = 0; i < sorted.length; i++) {
    if (i > 0) {
      const day = decayDayIndex(getLogStartTimestamp(sorted[i]), dayCutoffHour);
      if (day !== decayDayIndex(getLogStartTimestamp(sorted[i - 1]), dayCutoffHour)) dayEnds.push(i);
      const gapDecay = decayForGap(
        getLogEndTimestamp(sorted[i - 1]),
        getLogStartTimestamp(sorted[i]),
        behavior.xpDecay,
        dayCutoffHour,
      );
      decayLogCount += gapDecay;
      protectedLatestLogCount = gapDecay > 0 ? 1 : protectedLatestLogCount + 1;
    }
    prefixXp.push(prefixXp[i] + getLogXp(sorted[i], behavior));
    const cappedDecayLogCount = getLogsInOldestDays(
      [...dayEnds, i + 1],
      decayLogCount,
      i + 1 - protectedLatestLogCount,
    );
    highestXp = Math.max(highestXp, prefixXp[i + 1] - prefixXp[cappedDecayLogCount]);
  }

  return highestXp;
}

function decayForCompletedPeriods(
  sorted: LogEntry[],
  now: number,
  decay: NonNullable<BehaviorEntry['xpDecay']>,
  everyDays: number,
  dayCutoffHour: number,
): number {
  const firstPeriod = decayPeriodIndex(getLogStartTimestamp(sorted[0]), everyDays, dayCutoffHour);
  const currentPeriod = decayPeriodIndex(now, everyDays, dayCutoffHour);
  if (currentPeriod <= firstPeriod) return 0;

  const totals = new Map<number, number>();
  for (const log of sorted) {
    const period = decayPeriodIndex(getLogStartTimestamp(log), everyDays, dayCutoffHour);
    if (period < firstPeriod || period >= currentPeriod) continue;
    totals.set(period, (totals.get(period) ?? 0) + logPeriodValue(log, decay));
  }

  let failedPeriods = 0;
  for (let period = firstPeriod; period < currentPeriod; period++) {
    if (!periodMeetsTarget(totals.get(period) ?? 0, decay)) failedPeriods++;
  }
  return failedPeriods;
}

function getProtectedLatestPeriodLogCount(
  sorted: LogEntry[],
  now: number,
  decay: NonNullable<BehaviorEntry['xpDecay']>,
  everyDays: number,
  dayCutoffHour: number,
): number {
  const counts = new Map<number, number>();
  const totals = new Map<number, number>();
  for (const log of sorted) {
    const period = decayPeriodIndex(getLogStartTimestamp(log), everyDays, dayCutoffHour);
    counts.set(period, (counts.get(period) ?? 0) + 1);
    totals.set(period, (totals.get(period) ?? 0) + logPeriodValue(log, decay));
  }

  const currentPeriod = decayPeriodIndex(now, everyDays, dayCutoffHour);
  let period = decayPeriodIndex(getLogStartTimestamp(sorted[sorted.length - 1]), everyDays, dayCutoffHour);
  let protectedCount = 0;
  if (period < currentPeriod - 1) return 0;

  while (period <= currentPeriod) {
    const count = counts.get(period) ?? 0;
    if (count === 0) break;
    if (period !== currentPeriod && !periodMeetsTarget(totals.get(period) ?? 0, decay)) break;
    protectedCount += count;
    period -= 1;
  }

  return protectedCount;
}

/** Operational day number of a timestamp, cached: building the Dates for every log on every render was slow
 *  enough to freeze the app when the Routines Decay filter worked out XP for all behaviours. */
const operationalDayCache = new Map<number, number>();
const OPERATIONAL_DAY_CACHE_LIMIT = 300_000;

export function operationalDayIndex(timestamp: number, dayCutoffHour: number): number {
  const key = timestamp * 24 + dayCutoffHour;
  const cached = operationalDayCache.get(key);
  if (cached !== undefined) return cached;
  const day = operationalDayDiff(timestamp, 0, dayCutoffHour);
  if (operationalDayCache.size >= OPERATIONAL_DAY_CACHE_LIMIT) operationalDayCache.clear();
  operationalDayCache.set(key, day);
  return day;
}

function decayPeriodIndex(timestamp: number, everyDays: number, dayCutoffHour: number): number {
  return Math.floor(operationalDayIndex(timestamp, dayCutoffHour) / everyDays);
}

/** Time remaining in the current decay cycle (until the next decay event).
 *  Returns null when XP is off, no decay config, or invalid config.
 *  When the behavior has no logs yet, returns a full cycle (no decay has accrued).
 *
 *  Uses fractional ms diff so the bar shows continuous progress (e.g. 16h after
 *  a 1-day cycle is 33% remaining, not 100%). Note: the actual decay tick uses
 *  calendar-day diff for day/week/month settings (see `getDecayLogCount`);
 *  this is a smoother visual approximation. */
export function getTimeUntilNextDecay(
  behavior: BehaviorEntry,
  now: number = Date.now(),
): {
  daysLeft: number;
  everyDays: number;
  every: number;
  unit: XpDecayUnit;
} | null {
  if (behavior.xpEnabled !== true) return null;
  const decay = behavior.xpDecay;
  if (!isValidDecay(decay)) return null;
  const everyDays =
    decay.unit === 'hours' ? decayEveryInDays(decay.every, decay.unit) : decayEveryInDays(1, decay.unit);
  if (!Number.isFinite(everyDays) || everyDays <= 0) return null;

  const lastTimestamp = behavior.lastTimestamp;
  if (lastTimestamp === null) {
    return { daysLeft: everyDays, everyDays, every: decay.every, unit: decay.unit };
  }

  const daysSinceLastLog = Math.max(0, (now - lastTimestamp) / MS_PER_DAY);
  if (hasThenDecay(decay)) {
    const period = getDecayPeriodDays(decay);
    const then = decayEveryInDays(decay.thenEvery as number, decay.thenUnit ?? 'days');
    const cycle = daysSinceLastLog < period ? period : then;
    const left = daysSinceLastLog < period ? period - daysSinceLastLog : then - ((daysSinceLastLog - period) % then);
    return { daysLeft: left, everyDays: cycle, every: decay.every, unit: decay.unit };
  }
  const daysLeft = everyDays - (daysSinceLastLog % everyDays);
  return { daysLeft, everyDays, every: decay.every, unit: decay.unit };
}

/** Share of the decay window left at or above which a desirable behavior's decay is calm (green). */
export const DECAY_GREEN_SHARE = 0.5;
/** Share of the decay window left below which decay is urgent (red). */
export const DECAY_RED_SHARE = 0.1;
/** Red share for "every N hours" decay, which has short windows: a sixth of the window. */
export const DECAY_RED_SHARE_HOURS = 1 / 6;

export type DecayUrgency = 'calm' | 'soon' | 'urgent';

const DAYS_PER_5_MIN = 5 / (24 * 60);

/** Rounding step for thresholds: whole days for windows of a week or more, whole hours for a day
 *  or more, else 5 minutes. */
function decayThresholdStep(everyDays: number): number {
  if (everyDays >= 7) return 1;
  if (everyDays >= 1) return 1 / 24;
  return DAYS_PER_5_MIN;
}

/** Time left (in days) at which decay turns amber and red: green from half the window (rounded
 *  down), red under a tenth of it (a sixth for hourly decay), rounded up.
 *  Daily 12h / 3h, weekly 3d / 1d, monthly 15d / 3d, every 6h 3h / 1h. */
export function getDecayThresholds(everyDays: number, unit?: XpDecayUnit): { greenDays: number; redDays: number } {
  const redShare = unit === 'hours' ? DECAY_RED_SHARE_HOURS : DECAY_RED_SHARE;
  const step = decayThresholdStep(everyDays);
  // Tolerance keeps float noise (e.g. 30 * 0.1 = 3.0000000000000004) from jumping a step.
  const eps = 1e-9;
  return {
    greenDays: Math.floor((everyDays * DECAY_GREEN_SHARE) / step + eps) * step,
    redDays: Math.max(1, Math.ceil((everyDays * redShare) / step - eps)) * step,
  };
}

/** Urgency of the next decay, scaled to the decay window so the color means the same
 *  for hourly, daily, weekly and monthly decay (weekly: green >= 3d, red < 24h). */
export function getDecayUrgency(daysLeft: number, everyDays: number, unit?: XpDecayUnit): DecayUrgency {
  if (!(everyDays > 0)) return 'calm';
  const { greenDays, redDays } = getDecayThresholds(everyDays, unit);
  // Small tolerance so float noise at an exact boundary (e.g. 3d left) stays on the calmer side.
  const left = daysLeft + 1e-9;
  if (left >= greenDays) return 'calm';
  if (left < redDays) return 'urgent';
  return 'soon';
}

/** XP required to advance from level n to level n+1: 25 + 10n + 5n² */
export function xpRequiredForLevel(n: number): number {
  return 25 + 10 * n + 5 * n * n;
}

/** Total XP needed to reach level n (cumulative). */
export function cumulativeXpForLevel(n: number): number {
  if (n <= 0) return 0;
  const sumK = ((n - 1) * n) / 2;
  const sumK2 = ((n - 1) * n * (2 * n - 1)) / 6;
  return 25 * n + 10 * sumK + 5 * sumK2;
}

/** Find the highest level whose cumulative XP ≤ given xp. */
export function getLevel(xp: number): number {
  let n = 0;
  while (cumulativeXpForLevel(n + 1) <= xp) {
    n++;
  }
  return n;
}

/** Level of the top rank (SSS+). From here on the XP bar stays full and there are no more level-ups. */
export const MAX_RANK_LEVEL = 9;

/** getLevel capped at the top rank's level: what ranks, XP bars and level-ups go by. */
export function getRankLevel(xp: number): number {
  return Math.min(MAX_RANK_LEVEL, getLevel(xp));
}

/** Progress within the current level (0–1); always 1 at the top rank. */
export function getLevelProgress(xp: number): number {
  const level = getLevel(xp);
  if (level >= MAX_RANK_LEVEL) return 1;
  const earnedInLevel = xp - cumulativeXpForLevel(level);
  return earnedInLevel / xpRequiredForLevel(level);
}

/** XP earned within the current level; a full level's worth at the top rank. */
export function getLevelXp(xp: number): number {
  const level = getLevel(xp);
  if (level >= MAX_RANK_LEVEL) return xpRequiredForLevel(MAX_RANK_LEVEL);
  return xp - cumulativeXpForLevel(level);
}

/** XP remaining until the next level; 0 at the top rank. */
export function getXpToNextLevel(xp: number): number {
  const level = getLevel(xp);
  if (level >= MAX_RANK_LEVEL) return 0;
  return xpRequiredForLevel(level) - (xp - cumulativeXpForLevel(level));
}

/** Whole-number "current/required" XP for a level bar; current is floored so a bar never reads full before levelling up. */
export function getLevelXpNumbers(xp: number): { current: number; required: number } {
  const inLevel = getLevelXp(xp);
  return { current: Math.floor(inLevel), required: Math.round(inLevel + getXpToNextLevel(xp)) };
}
