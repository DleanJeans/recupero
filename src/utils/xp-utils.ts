import type { BehaviorEntry, LogEntry, XpDecayUnit } from '../types/behavior';
import { NAP_MAX_HOURS } from './adenosine-utils';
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
 *  3 (REC-70): those days start when you wake from the Sleep log, else at the day cut-off.
 *  4: misses only take days logged before them; the day of a log is never a missed one; logged hours count toward
 *  the day they end.
 *  5: weekly periods start on Sunday; a day starts at the wake-up near the cut-off, not one later in the day.
 *  6 (REC-30): Sleep with flat XP and an hours target earns by the period's total hours, nothing under the target. */
export const XP_DECAY_RULE = 6;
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

/** Days lost `days` days after the last log: one once a whole period of days without a log is over, then one per
 *  `thenEvery`. The log's own day and the later day (still running, or logged) are not days without a log. */
function thenGapTicks(days: number, decay: Decay): number {
  const missedDays = days - 1;
  const period = getDecayPeriodDays(decay);
  if (missedDays < period) return 0;
  return 1 + Math.floor((missedDays - period) / decayEveryInDays(decay.thenEvery as number, decay.thenUnit ?? 'days'));
}

/** Count of the oldest chronological logs lost to decay (every mode but logged hours). Walks the logs in order: each
 *  decay tick takes every log of the oldest day left (REC-70), but only from days logged before it, so ticks left over
 *  from a long break never eat later logs. A day that also has logs after the gap is kept whole.
 *  `onLog` reports the lost count once each log is added. */
function walkDecay(
  sorted: LogEntry[],
  now: number,
  decay: Decay,
  dayCutoffHour: number,
  onLog?: (index: number, lost: number) => void,
  /** Reports the logs `from`..`to` taken by the ticks between log `index` and the next one. */
  onGap?: (index: number, from: number, to: number) => void,
): number {
  const byPeriod = decay.unit !== 'hours';
  const everyDays = getDecayPeriodDays(decay);
  const offset = getPeriodOffset(decay, dayCutoffHour);
  const periodOf = (ts: number) => decayPeriodIndex(ts, everyDays, dayCutoffHour, offset);
  const currentPeriod = byPeriod ? periodOf(now) : 0;
  const dayOf = (index: number) => decayDayIndex(getLogStartTimestamp(sorted[index]), dayCutoffHour);
  let lost = 0;
  let periodValue = 0;

  /** Ticks between a log and the next one (or now). */
  const getTicks = (log: LogEntry, laterMs: number, isNow: boolean): number => {
    if (!byPeriod) return decayForGap(getLogEndTimestamp(log), laterMs, decay, dayCutoffHour, isNow);
    const period = periodOf(getLogStartTimestamp(log));
    const laterPeriod = Math.min(currentPeriod, periodOf(laterMs));
    if (laterPeriod <= period) return 0;
    const failed = periodMeetsTarget(periodValue, decay) ? 0 : 1;
    periodValue = 0;
    if (!hasThenDecay(decay)) return failed + laterPeriod - period - 1;
    const days =
      operationalDayIndex(Math.min(laterMs, now), dayCutoffHour) -
      operationalDayIndex(getLogEndTimestamp(log), dayCutoffHour);
    return failed + thenGapTicks(days, decay);
  };

  for (let i = 0; i < sorted.length; i++) {
    periodValue += logPeriodValue(sorted[i], decay);
    onLog?.(i, lost);
    const end = i + 1;
    const isLast = end === sorted.length;
    let ticks = getTicks(sorted[i], isLast ? now : getLogStartTimestamp(sorted[end]), isLast);
    const lostBefore = lost;
    for (; ticks > 0 && lost < end; ticks--) {
      const day = dayOf(lost);
      let dayEnd = lost + 1;
      while (dayEnd < end && dayOf(dayEnd) === day) dayEnd++;
      if (!isLast && dayEnd === end && dayOf(end) === day) break;
      lost = dayEnd;
    }
    if (lost > lostBefore) onGap?.(i, lostBefore, lost);
  }
  return lost;
}

/** XP really lost in each gap between two logs, keyed by the earlier log's id. Empty when decay counts logged hours,
 *  which judges whole periods rather than gaps. */
export function getDecayXpByGap(
  behavior: BehaviorEntry,
  now: number = Date.now(),
  dayCutoffHour = 0,
): Map<string, number> {
  const out = new Map<string, number>();
  const { xpDecay, logs } = behavior;
  if (!behavior.xpEnabled || !isValidDecay(xpDecay) || isDurationDecay(xpDecay) || logs.length === 0) return out;
  const sorted = getChronologicalLogs(logs);
  walkDecay(sorted, now, xpDecay, dayCutoffHour, undefined, (i, from, to) => {
    let xp = 0;
    for (let j = from; j < to; j++) xp += getLogXp(sorted[j], behavior);
    out.set(sorted[i].id, xp);
  });
  return out;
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

  if (isDurationDecay(xpDecay)) return getFailedPeriodLogs(sorted, behavior.id, now, xpDecay, dayCutoffHour).length;
  return walkDecay(sorted, now, xpDecay, dayCutoffHour);
}

/** A wake-up this long before the cut-off already starts the next day. */
const EARLY_WAKE_HOURS = 2;
/** A sleep ending later than this clock hour (or 11 hours after a late cut-off) doesn't start the day. */
const LATEST_WAKE_HOUR = 14;
const LATEST_WAKE_AFTER_CUTOFF_HOURS = 11;

/** Wake-up time that starts each operational day: the first main sleep ending around the cut-off. */
let wakeByDay: { version: number; dayCutoffHour: number; map: Map<number, number> } | undefined;

function getWakeByDay(dayCutoffHour: number): Map<number, number> {
  const version = getWakeIndexVersion();
  if (wakeByDay && wakeByDay.version === version && wakeByDay.dayCutoffHour === dayCutoffHour) return wakeByDay.map;
  const map = new Map<number, number>();
  const latest = Math.max(LATEST_WAKE_HOUR - dayCutoffHour, LATEST_WAKE_AFTER_CUTOFF_HOURS);
  for (const anchor of getWakeIndex()?.anchors ?? []) {
    if (anchor.kind !== 'sleep') continue;
    const end = new Date(anchor.end);
    // Clock hours from the cut-off, from EARLY_WAKE_HOURS before it up to 22 hours after.
    const sinceCutoff =
      ((end.getHours() + end.getMinutes() / 60 - dayCutoffHour + EARLY_WAKE_HOURS + 24) % 24) - EARLY_WAKE_HOURS;
    if (sinceCutoff > latest) continue;
    const day = operationalDayIndex(anchor.end + EARLY_WAKE_HOURS * MS_PER_HOUR, dayCutoffHour);
    if (!map.has(day)) map.set(day, anchor.end);
  }
  wakeByDay = { version, dayCutoffHour, map };
  return map;
}

/** The day a log belongs to when decay takes whole days (REC-70): a day starts when you wake from that day's
 *  Sleep log, so a late night still counts as the day before. Days with no such Sleep log start at the cut-off. */
export function decayDayIndex(timestamp: number, dayCutoffHour: number): number {
  const day = operationalDayIndex(timestamp, dayCutoffHour);
  const wakes = getWakeByDay(dayCutoffHour);
  const next = wakes.get(day + 1);
  if (next !== undefined && timestamp >= next) return day + 1;
  const wake = wakes.get(day);
  return wake !== undefined && timestamp < wake ? day - 1 : day;
}

/** The period each chronological log's hours count toward in logged-hours decay: the day it ends, so a night goes
 *  with the day you wake up to and that day's naps. A night's sleep that ends before the day cut-off still belongs to
 *  the calendar day it ends on. */
function getDurationPeriods(
  sorted: LogEntry[],
  behaviorId: string,
  everyDays: number,
  dayCutoffHour: number,
  offset: number,
): number[] {
  const isSleep = getWakeIndex()?.sleepBehaviorIds.has(behaviorId) === true;
  const periods: number[] = [];
  for (const log of sorted) {
    const end = getLogEndTimestamp(log);
    const isNight = isSleep && getLogDurationMs(log) >= NAP_MAX_HOURS * MS_PER_HOUR;
    // Noon is past any cut-off, so it gives the calendar day.
    const at = isNight ? new Date(end).setHours(12, 0, 0, 0) : end;
    const period = decayPeriodIndex(at, everyDays, dayCutoffHour, offset);
    // Never before the previous log's: a nap between that night and the cut-off goes with the night.
    periods.push(Math.max(period, periods[periods.length - 1] ?? period));
  }
  return periods;
}

/** Hours-per-period decay: every log of a finished period that missed the hour target is lost together
 *  (a sleep and a nap on the same short day both decay). The current period is never judged yet. */
function getFailedPeriodLogs(
  sorted: LogEntry[],
  behaviorId: string,
  now: number,
  decay: Decay,
  dayCutoffHour: number,
): LogEntry[] {
  const everyDays = getDecayPeriodDays(decay);
  const offset = getPeriodOffset(decay, dayCutoffHour);
  const currentPeriod = decayPeriodIndex(now, everyDays, dayCutoffHour, offset);
  const periods = getDurationPeriods(sorted, behaviorId, everyDays, dayCutoffHour, offset);
  const totals = new Map<number, number>();
  sorted.forEach((log, i) => {
    totals.set(periods[i], (totals.get(periods[i]) ?? 0) + logPeriodValue(log, decay));
  });
  return sorted.filter((_, i) => periods[i] < currentPeriod && !periodMeetsTarget(totals.get(periods[i]) ?? 0, decay));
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

/** Effective log count for a behavior after applying XP decay. Floors at 0.
 *  Returns the raw log count when XP is off (decay is implicitly 0). */
export function getEffectiveLogCount(behavior: BehaviorEntry, now: number = Date.now(), dayCutoffHour = 0): number {
  return Math.max(0, behavior.logs.length - getDecayLogCount(behavior, now, dayCutoffHour));
}

export function getDecayedLogs(behavior: BehaviorEntry, now: number = Date.now(), dayCutoffHour = 0): LogEntry[] {
  const { xpDecay } = behavior;
  if (behavior.xpEnabled && isDurationDecay(xpDecay) && isValidDecay(xpDecay) && behavior.logs.length > 0) {
    return getFailedPeriodLogs(getChronologicalLogs(behavior.logs), behavior.id, now, xpDecay, dayCutoffHour);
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

type XpBehavior = Pick<BehaviorEntry, 'flatLogXp'> &
  Partial<Pick<BehaviorEntry, 'id' | 'type' | 'wakeBonusOff' | 'logs' | 'xpEnabled' | 'xpDecay'>>;

type HoursTargetBehavior = XpBehavior & { id: string; logs: LogEntry[]; xpDecay: Decay };

/** True when XP goes by hours per period instead of per log (REC-30): a Sleep behavior with flat XP whose decay
 *  counts logged hours. A period under the target earns nothing; one that reaches it earns flat XP x hours / target,
 *  however many logs it is made of. */
export function earnsByHoursTarget(behavior: XpBehavior | undefined): behavior is HoursTargetBehavior {
  return (
    !!behavior?.xpEnabled &&
    !!behavior.id &&
    !!behavior.logs &&
    getFlatLogXp(behavior) != null &&
    isDurationDecay(behavior.xpDecay) &&
    isValidDecay(behavior.xpDecay) &&
    getWakeIndex()?.sleepBehaviorIds.has(behavior.id) === true
  );
}

interface PeriodHours {
  key: string;
  /** Each saved log by id, with the period its hours count toward. */
  logs: Map<string, { log: LogEntry; period: number }>;
  /** Logged hours of each period. */
  totals: Map<number, number>;
}

const periodHoursCache = new WeakMap<LogEntry[], PeriodHours>();

/** Periods of the hours-target rule, split the same way as logged-hours decay. */
function getPeriodHours(logs: LogEntry[], behaviorId: string, decay: Decay, dayCutoffHour: number): PeriodHours {
  const everyDays = getDecayPeriodDays(decay);
  const offset = getPeriodOffset(decay, dayCutoffHour);
  const key = `${getWakeIndexVersion()}|${dayCutoffHour}|${everyDays}|${offset}`;
  const cached = periodHoursCache.get(logs);
  if (cached?.key === key) return cached;
  const sorted = getChronologicalLogs(logs);
  const periods = getDurationPeriods(sorted, behaviorId, everyDays, dayCutoffHour, offset);
  const result: PeriodHours = { key, logs: new Map(), totals: new Map() };
  sorted.forEach((log, i) => {
    result.logs.set(log.id, { log, period: periods[i] });
    result.totals.set(periods[i], (result.totals.get(periods[i]) ?? 0) + logPeriodValue(log, decay));
  });
  periodHoursCache.set(logs, result);
  return result;
}

/** Logs of periods still short of the hours target, today's included (see `earnsByHoursTarget`). */
export function getShortTargetLogs(behavior: BehaviorEntry, dayCutoffHour = 0): LogEntry[] {
  if (!earnsByHoursTarget(behavior)) return [];
  const { logs, id, xpDecay: decay } = behavior;
  const periods = getPeriodHours(logs, id, decay, dayCutoffHour);
  return logs.filter(log => {
    const period = periods.logs.get(log.id)?.period;
    return period != null && !periodMeetsTarget(periods.totals.get(period) ?? 0, decay);
  });
}

/** A saved log's share of its period's XP. A log not saved yet (running timer, log form) gets what it would add,
 *  which includes the period's earlier hours once it reaches the target. */
function getHoursTargetXp(log: LogEntry, behavior: HoursTargetBehavior): number {
  const { logs, id, xpDecay: decay } = behavior;
  const dayCutoffHour = getWakeIndex()?.dayCutoffHour ?? 0;
  const flat = getFlatLogXp(behavior) as number;
  const hours = logPeriodValue(log, decay);
  const xpFor = (total: number) => (periodMeetsTarget(total, decay) ? (total / decay.every) * flat : 0);
  const periods = getPeriodHours(logs, id, decay, dayCutoffHour);
  const saved = periods.logs.get(log.id);
  if (saved && saved.log.timestamp === log.timestamp && saved.log.endTimestamp === log.endTimestamp) {
    const total = periods.totals.get(saved.period) ?? 0;
    return periodMeetsTarget(total, decay) ? Number(((hours / decay.every) * flat).toFixed(1)) : 0;
  }
  const others = saved ? logs.filter(other => other.id !== log.id) : logs;
  const draft = getPeriodHours([...others, log], id, decay, dayCutoffHour);
  const total = draft.totals.get(draft.logs.get(log.id)?.period as number) ?? 0;
  return Number((xpFor(total) - xpFor(total - hours)).toFixed(1));
}

/** XP of one log before the wake-up bonus: its minutes, or the behavior's flat XP when set. Sleep with an hours
 *  target goes by hours instead (see `earnsByHoursTarget`). */
export function getBaseLogXp(log: BehaviorEntry['logs'][number], behavior?: XpBehavior): number {
  if (earnsByHoursTarget(behavior)) return getHoursTargetXp(log, behavior);
  return getFlatLogXp(behavior) ?? getLogDurationMinutes(log);
}

/** XP of one log: its minutes (or the behavior's flat XP), times the wake-up bonus at that time. */
export function getLogXp(log: BehaviorEntry['logs'][number], behavior?: XpBehavior): number {
  const base = getBaseLogXp(log, behavior);
  const multiplier = base > 0 ? getLogWakeMultiplier(log, behavior) : undefined;
  return multiplier == null ? base : Number((base * multiplier).toFixed(1));
}

/** XP a running session would log. With `startedAt` it includes the wake-up bonus, like the saved log. */
export function getTimerXp(durationMs: number, behavior?: XpBehavior, startedAt?: number): number {
  if (startedAt != null && durationMs > 0) {
    return getLogXp({ id: '', timestamp: startedAt, endTimestamp: startedAt + durationMs }, behavior);
  }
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
    const offset = getPeriodOffset(decay, dayCutoffHour);
    const periods = getDurationPeriods(sorted, behavior.id, everyDays, dayCutoffHour, offset);
    let period = periods[0];
    let periodXp = 0;
    let periodValue = 0;
    for (const [i, log] of sorted.entries()) {
      const logPeriod = periods[i];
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
  let highestXp = getEffectiveXp(behavior, now, dayCutoffHour);
  if (!isValidDecay(behavior.xpDecay)) return highestXp;
  const prefixXp = [0];
  walkDecay(sorted, now, behavior.xpDecay, dayCutoffHour, (i, lost) => {
    prefixXp.push(prefixXp[i] + getLogXp(sorted[i], behavior));
    highestXp = Math.max(highestXp, prefixXp[i + 1] - prefixXp[lost]);
  });
  return highestXp;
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

function decayPeriodIndex(timestamp: number, everyDays: number, dayCutoffHour: number, offset = 0): number {
  return Math.floor((operationalDayIndex(timestamp, dayCutoffHour) - offset) / everyDays);
}

/** Days to shift period boundaries by, so weekly periods start on Sunday like the app's weeks. */
function getPeriodOffset(decay: Decay, dayCutoffHour: number): number {
  if (decay.unit !== 'weeks') return 0;
  // A known Sunday.
  return operationalDayIndex(new Date(2023, 0, 1, 12).getTime(), dayCutoffHour) % 7;
}

/** When operational day `day` begins (the cut-off), for a day after `now`'s. */
function getDayStartAfter(now: number, day: number, dayCutoffHour: number): number {
  const date = new Date(now);
  date.setHours(dayCutoffHour, 0, 0, 0);
  if (date.getTime() <= now) date.setDate(date.getDate() + 1);
  const skip = day - operationalDayIndex(date.getTime(), dayCutoffHour);
  if (skip > 0) date.setDate(date.getDate() + skip);
  return date.getTime();
}

/** Time remaining in the current decay cycle (until the next decay event).
 *  Returns null when XP is off, no decay config, invalid config, or XP goes by an hours target (nothing to lose).
 *  When the behavior has no logs yet, returns a full cycle (no decay has accrued).
 *
 *  Uses fractional ms diff so the bar shows continuous progress (e.g. 16h after
 *  a 1-day cycle is 33% remaining, not 100%). Note: the actual decay tick uses
 *  calendar-day diff for day/week/month settings (see `getDecayLogCount`);
 *  this is a smoother visual approximation. */
export function getTimeUntilNextDecay(
  behavior: BehaviorEntry,
  now: number = Date.now(),
  dayCutoffHour = 0,
): {
  daysLeft: number;
  everyDays: number;
  every: number;
  unit: XpDecayUnit;
} | null {
  if (behavior.xpEnabled !== true || earnsByHoursTarget(behavior)) return null;
  const decay = behavior.xpDecay;
  if (!isValidDecay(decay)) return null;
  const everyDays =
    decay.unit === 'hours' ? decayEveryInDays(decay.every, decay.unit) : decayEveryInDays(1, decay.unit);
  if (!Number.isFinite(everyDays) || everyDays <= 0) return null;

  const lastTimestamp = behavior.lastTimestamp;
  if (lastTimestamp === null) {
    return { daysLeft: everyDays, everyDays, every: decay.every, unit: decay.unit };
  }

  // These lose XP at a day cut-off, so count down to that rather than from the last log.
  if (isDurationDecay(decay) || hasThenDecay(decay)) {
    const lossAt = isDurationDecay(decay)
      ? getHoursLossTime(behavior, decay, now, dayCutoffHour)
      : getThenLossTime(behavior, decay, now, dayCutoffHour);
    if (lossAt === undefined) return null;
    const cycle = lossAt.cycleDays;
    return { daysLeft: (lossAt.at - now) / MS_PER_DAY, everyDays: cycle, every: decay.every, unit: decay.unit };
  }

  const daysSinceLastLog = Math.max(0, (now - lastTimestamp) / MS_PER_DAY);
  const daysLeft = everyDays - (daysSinceLastLog % everyDays);
  return { daysLeft, everyDays, every: decay.every, unit: decay.unit };
}

/** Logged hours: XP is lost when a period that is still short of the target ends. Undefined while nothing is at risk. */
function getHoursLossTime(
  behavior: BehaviorEntry,
  decay: Decay,
  now: number,
  dayCutoffHour: number,
): { at: number; cycleDays: number } | undefined {
  const everyDays = getDecayPeriodDays(decay);
  const offset = getPeriodOffset(decay, dayCutoffHour);
  const current = decayPeriodIndex(now, everyDays, dayCutoffHour, offset);
  const sorted = getChronologicalLogs(behavior.logs);
  const periods = getDurationPeriods(sorted, behavior.id, everyDays, dayCutoffHour, offset);
  const totals = new Map<number, number>();
  sorted.forEach((log, i) => {
    if (periods[i] >= current) totals.set(periods[i], (totals.get(periods[i]) ?? 0) + logPeriodValue(log, decay));
  });
  const short = [...totals].filter(([, value]) => !periodMeetsTarget(value, decay)).map(([period]) => period);
  if (short.length === 0) return undefined;
  const endDay = (Math.min(...short) + 1) * everyDays + offset;
  return { at: getDayStartAfter(now, endDay, dayCutoffHour), cycleDays: everyDays };
}

/** "Then decay every": the cut-off of the next day on which the walk takes another day of logs. */
function getThenLossTime(
  behavior: BehaviorEntry,
  decay: Decay,
  now: number,
  dayCutoffHour: number,
): { at: number; cycleDays: number } | undefined {
  const sorted = getChronologicalLogs(behavior.logs);
  const last = sorted[sorted.length - 1];
  if (!last) return undefined;
  const everyDays = getDecayPeriodDays(decay);
  const offset = getPeriodOffset(decay, dayCutoffHour);
  const lastPeriod = decayPeriodIndex(getLogStartTimestamp(last), everyDays, dayCutoffHour, offset);
  const periodEnd = (lastPeriod + 1) * everyDays + offset;
  const today = operationalDayIndex(now, dayCutoffHour);
  const lastDay = operationalDayIndex(getLogEndTimestamp(last), dayCutoffHour);
  // The period of the last log is judged when it ends, on what it holds.
  const value = sorted.reduce(
    (total, log) =>
      decayPeriodIndex(getLogStartTimestamp(log), everyDays, dayCutoffHour, offset) === lastPeriod
        ? total + logPeriodValue(log, decay)
        : total,
    0,
  );
  if (today < periodEnd && !periodMeetsTarget(value, decay)) {
    return { at: getDayStartAfter(now, periodEnd, dayCutoffHour), cycleDays: everyDays };
  }
  const thenDays = decayEveryInDays(decay.thenEvery as number, decay.thenUnit ?? 'days');
  const ticks = thenGapTicks(today - lastDay, decay);
  const missed = ticks === 0 ? everyDays : everyDays + ticks * thenDays;
  const day = Math.max(periodEnd, lastDay + missed + 1);
  return { at: getDayStartAfter(now, day, dayCutoffHour), cycleDays: ticks === 0 ? everyDays : thenDays };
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
