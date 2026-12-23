import type { BehaviorEntry } from '../types/behavior';
import type { CravingLog, UrgeLevel } from '../types/craving';
import type { NeedConfig, NeedMetadataSource } from '../types/need';
import type { CopingUrge, UrgeCheckIn } from '../types/urge';
import { getRefillBehaviorIds } from './need-utils';

const MS_PER_HOUR = 3_600_000;
export const URGE_DEFAULT_LINE = 70;
export const URGE_DEFAULT_RESIST_DROP = 40;
/** Full-in time when there are too few logs to learn from. */
export const URGE_DEFAULT_FULL_IN_HOURS = 24;
export const URGE_MIN_FULL_IN_HOURS = 1;
export const URGE_MAX_FULL_IN_HOURS = 24 * 60;
/** How many of the most recent gaps between logs the learned rate looks at. */
const LEARN_GAPS = 10;
/** Logs closer together than this count as one session (e.g. several games in a row). */
const SESSION_GAP_MS = 30 * 60_000;

export function createCopingUrge(behaviorId: string, now: number): CopingUrge {
  return { behaviorId, addedAt: now, line: URGE_DEFAULT_LINE, resistDrop: URGE_DEFAULT_RESIST_DROP };
}

/** Median gap between recent sessions of the behaviour, in hours. Undefined with fewer than two sessions. */
export function getLearnedFullInHours(logTimestamps: number[]): number | undefined {
  const sorted = [...logTimestamps].sort((a, b) => a - b);
  const sessions: number[] = [];
  for (const ts of sorted) {
    if (sessions.length === 0 || ts - sessions[sessions.length - 1] > SESSION_GAP_MS) sessions.push(ts);
    else sessions[sessions.length - 1] = ts;
  }
  if (sessions.length < 2) return undefined;
  const gaps = sessions
    .slice(1)
    .map((ts, i) => ts - sessions[i])
    .slice(-LEARN_GAPS)
    .sort((a, b) => a - b);
  const mid = Math.floor(gaps.length / 2);
  const median = gaps.length % 2 ? gaps[mid] : (gaps[mid - 1] + gaps[mid]) / 2;
  return clampFullInHours(median / MS_PER_HOUR);
}

function clampFullInHours(hours: number): number {
  return Math.min(URGE_MAX_FULL_IN_HOURS, Math.max(URGE_MIN_FULL_IN_HOURS, hours));
}

/** How far each check-in moves the rate toward the rate it implies (same as needs). */
export const URGE_LEARN_WEIGHT = 0.25;
/** Most a single check-in can change the rate, as a fraction of it. */
export const URGE_LEARN_MAX_STEP = 0.15;
/** A check-in closer than this to the last known point only sets the level. */
export const URGE_LEARN_MIN_GAP_MS = 0.5 * MS_PER_HOUR;

/** Choices on the urge screen, from none to intense; 20-100 match the 1-5 scale of Ride it out. */
export const URGE_CHECK_INS: ReadonlyArray<{ label: string; level: number }> = [
  { label: 'None', level: 0 },
  { label: 'Faint', level: 20 },
  { label: 'Mild', level: 40 },
  { label: 'Steady', level: 60 },
  { label: 'Strong', level: 80 },
  { label: 'Intense', level: 100 },
];

/**
 * The full-in time after one check-in: the rate moves part of the way toward the rise the check-in implies
 * since the last known point. The urge-building twin of `learnEmptyHours` for needs.
 */
export function learnUrgeFullInHours(
  fullInHours: number,
  anchor: { ts: number; level: number } | undefined,
  checkIn: { ts: number; level: number },
): number {
  if (!anchor) return fullInHours;
  const elapsedMs = checkIn.ts - anchor.ts;
  if (elapsedMs < URGE_LEARN_MIN_GAP_MS) return fullInHours;
  const hours = elapsedMs / MS_PER_HOUR;
  const rate = 100 / fullInHours;
  const atTop = checkIn.level >= 100;
  // At 100% the bar can't show how far past full it went: it can only say the urge built at least this fast.
  if (atTop && anchor.level + rate * hours >= 100) return fullInHours;
  let implied = Math.max(0, checkIn.level - anchor.level) / hours;
  if (atTop) implied = Math.max(implied, rate);
  const target = rate + URGE_LEARN_WEIGHT * (implied - rate);
  const next = Math.min(rate * (1 + URGE_LEARN_MAX_STEP), Math.max(rate * (1 - URGE_LEARN_MAX_STEP), target));
  return Math.round(clampFullInHours(100 / next) * 10) / 10;
}

export interface UrgeRatePoint {
  ts: number;
  fullInHours: number;
}

export interface UrgeState {
  /** 0-100. */
  level: number;
  /** Percentage points per hour. */
  perHour: number;
  fullInHours: number;
  /** The rate before any check-in changed it: set by hand, from the gaps between logs, or the default. */
  startHours: number;
  startSource: 'manual' | 'gaps' | 'default';
  /** How many check-ins (and first ride-out ratings) changed the rate. */
  learnedFrom: number;
  /** The start rate, then each learned change. */
  rateHistory: UrgeRatePoint[];
  /** When the bar reaches the line; undefined when it already has. */
  crossesLineAt?: number;
  lastDoneAt?: number;
  /** Levels at the requested sample times. */
  samples: Array<{ ts: number; level: number }>;
}

type UrgeEvent =
  | { ts: number; kind: 'reset' }
  | { ts: number; kind: 'set'; level: number; learn: boolean }
  | { ts: number; kind: 'drop' };

const EVENT_ORDER: Record<UrgeEvent['kind'], number> = { reset: 0, set: 1, drop: 2 };

function getStartRate(urge: CopingUrge, logTimestamps: number[]): Pick<UrgeState, 'startHours' | 'startSource'> {
  if (urge.fullInHours != null) return { startHours: clampFullInHours(urge.fullInHours), startSource: 'manual' };
  const gaps = getLearnedFullInHours(logTimestamps);
  return gaps != null
    ? { startHours: gaps, startSource: 'gaps' }
    : { startHours: URGE_DEFAULT_FULL_IN_HOURS, startSource: 'default' };
}

/**
 * Replays all saved history: the urge rises at its rate, a check-in or an urge rating (1-5) sets
 * it (rating x 20), a craving that ended without giving in lowers it by `resistDrop`, and a log of the
 * behaviour (giving in) resets it to 0. Each check-in, and the first rating of each ride, also teaches the
 * rate with `learnUrgeFullInHours`, so the rate is already learned from past rides.
 */
export function getUrgeState(
  urge: CopingUrge,
  logTimestamps: number[],
  cravings: CravingLog[],
  checkIns: readonly UrgeCheckIn[],
  now: number,
  sampleTimes: readonly number[] = [],
): UrgeState {
  const past = logTimestamps.filter(ts => ts <= now);
  const { startHours, startSource } = getStartRate(urge, past);
  // Learns from everything, or only after a rate set by hand.
  const learnFrom = urge.fullInSetAt ?? Number.NEGATIVE_INFINITY;
  const lastDoneAt = past.length ? Math.max(...past) : undefined;
  let fullInHours = startHours;
  let learnedFrom = 0;

  const events: UrgeEvent[] = [];
  for (const ts of past) events.push({ ts, kind: 'reset' });
  for (const checkIn of checkIns)
    if (checkIn.behaviorId === urge.behaviorId && checkIn.ts <= now)
      events.push({ ts: checkIn.ts, kind: 'set', level: checkIn.level, learn: true });
  for (const craving of cravings) {
    if (craving.behaviorId !== urge.behaviorId) continue;
    craving.ratings.forEach((rating, index) => {
      if (rating.ts <= now) events.push({ ts: rating.ts, kind: 'set', level: rating.level * 20, learn: index === 0 });
    });
    const end = craving.endedAt;
    if (craving.outcome == null || end == null || end > now) continue;
    events.push(craving.outcome === 'gaveIn' ? { ts: end, kind: 'reset' } : { ts: end, kind: 'drop' });
  }
  events.sort((a, b) => a.ts - b.ts || EVENT_ORDER[a.kind] - EVENT_ORDER[b.kind]);

  // Starts at 0% when the urge was added or at its first event, whichever is earlier. That start is a guess,
  // not something seen, so the first check-in after it sets the level without teaching the rate.
  let t = Math.min(urge.addedAt, now, events[0]?.ts ?? now);
  let level = 0;
  let anchor: { ts: number; level: number } | undefined;
  const rateHistory: UrgeRatePoint[] = [{ ts: urge.fullInSetAt ?? t, fullInHours }];

  const samples: Array<{ ts: number; level: number }> = [];
  const pending = [...sampleTimes].filter(ts => ts <= now).sort((a, b) => a - b);
  let next = 0;
  const levelAt = (to: number) => Math.min(100, level + ((to - t) / MS_PER_HOUR) * (100 / fullInHours));
  const rise = (to: number) => {
    while (next < pending.length && pending[next] < to) {
      const ts = pending[next++];
      samples.push({ ts, level: ts < t ? level : levelAt(ts) });
    }
    level = levelAt(to);
    t = to;
  };

  for (const event of events) {
    rise(event.ts);
    if (event.kind === 'set' && event.learn && event.ts >= learnFrom) {
      const learned = learnUrgeFullInHours(fullInHours, anchor, { ts: event.ts, level: event.level });
      if (learned !== fullInHours) {
        fullInHours = learned;
        learnedFrom++;
        rateHistory.push({ ts: event.ts, fullInHours });
      }
    }
    if (event.kind === 'reset') level = 0;
    else if (event.kind === 'set') level = event.level;
    else level = Math.max(0, level - urge.resistDrop);
    anchor = { ts: event.ts, level };
  }
  rise(Math.max(t, now));
  while (next < pending.length) samples.push({ ts: pending[next++], level });

  const perHour = 100 / fullInHours;
  const crossesLineAt = level >= urge.line ? undefined : now + ((urge.line - level) / perHour) * MS_PER_HOUR;
  return {
    level,
    perHour,
    fullInHours,
    startHours,
    startSource,
    learnedFrom,
    rateHistory,
    crossesLineAt,
    lastDoneAt,
    samples,
  };
}

export type UrgeHistoryKind = 'checkIn' | 'rodeOut' | 'did';

export interface UrgeHistoryEntry {
  key: string;
  kind: UrgeHistoryKind;
  ts: number;
  /** Check-in level, or the drop of a ride-out. */
  level?: number;
  /** The check-in's id, so it can be removed. */
  checkInId?: string;
}

/** The urge's recent check-ins, ride-outs and logs (giving in), newest first. */
export function getUrgeHistory(
  urge: CopingUrge,
  logs: ReadonlyArray<{ id: string; timestamp: number }>,
  cravings: readonly CravingLog[],
  checkIns: readonly UrgeCheckIn[],
  limit: number,
): UrgeHistoryEntry[] {
  const entries: UrgeHistoryEntry[] = [];
  for (const checkIn of checkIns)
    if (checkIn.behaviorId === urge.behaviorId)
      entries.push({
        key: `c${checkIn.id}`,
        kind: 'checkIn',
        ts: checkIn.ts,
        level: checkIn.level,
        checkInId: checkIn.id,
      });
  for (const craving of cravings)
    if (
      craving.behaviorId === urge.behaviorId &&
      craving.endedAt != null &&
      (craving.outcome === 'resisted' || craving.outcome === 'redirected')
    )
      entries.push({ key: `r${craving.id}`, kind: 'rodeOut', ts: craving.endedAt, level: urge.resistDrop });
  for (const log of logs) entries.push({ key: `l${log.id}`, kind: 'did', ts: log.timestamp });
  return entries.sort((a, b) => b.ts - a.ts).slice(0, limit);
}

/** Urge on the 1-5 scale used by Ride it out. */
export function toUrgeLevel(level: number): UrgeLevel {
  return Math.min(5, Math.max(1, Math.ceil(level / 20))) as UrgeLevel;
}

export type UrgeTone = 'past' | 'near' | 'calm';

export function getUrgeTone(level: number, line: number): UrgeTone {
  if (level >= line) return 'past';
  if (level >= line - 25) return 'near';
  return 'calm';
}

/** Short label for a full-in time: "20h", "3d", "2w". */
export function formatFullIn(hours: number): string {
  if (hours < 48) return `${Math.round(hours)}h`;
  if (hours < 24 * 14) return `${Math.round(hours / 24)}d`;
  return `${Math.round(hours / 168)}w`;
}

/** When the bar will reach the line, as a short phrase: "~2:30 PM", "Thu ~11 PM", "in 9d". */
export function formatCrossesAt(ts: number, now: number, formatClock: (ts: number) => string): string {
  const hours = (ts - now) / MS_PER_HOUR;
  const sameDay = new Date(ts).toDateString() === new Date(now).toDateString();
  if (sameDay) return `~${formatClock(ts)}`;
  if (hours < 24 * 6) {
    const day = new Date(ts).toLocaleDateString('en-US', { weekday: 'short' });
    return `${day} ~${formatClock(ts)}`;
  }
  return `in ${formatFullIn(hours)}`;
}

/** Urges sorted for the list: past the line first, then by level. */
export function sortUrges<T extends { state: UrgeState; urge: CopingUrge }>(items: T[]): T[] {
  return [...items].sort((a, b) => b.state.level / b.urge.line - a.state.level / a.urge.line);
}

/** Up to `limit` behaviours that fill a need, to offer as "Do instead" for the urges that cope for it. */
export function getDoInsteadBehaviors(
  config: NeedConfig,
  source: NeedMetadataSource | undefined,
  behaviors: BehaviorEntry[],
  urgeIds: ReadonlySet<string>,
  hidePrivate: boolean,
  now: number,
  limit = 3,
): BehaviorEntry[] {
  const byId = new Map(behaviors.map(behavior => [behavior.id, behavior]));
  return getRefillBehaviorIds(config, behaviors, source, now, 6)
    .filter(id => !urgeIds.has(id))
    .map(id => byId.get(id))
    .filter(
      (behavior): behavior is BehaviorEntry =>
        !!behavior && behavior.type !== 'undesirable' && (!hidePrivate || !behavior.private),
    )
    .slice(0, limit);
}

/** The line under an urge bar: when it hits the line (or that it's past it), then the need or when last done. */
export function formatUrgeDetail(
  state: Pick<UrgeState, 'crossesLineAt' | 'lastDoneAt'>,
  now: number,
  formatClock: (ts: number) => string,
  formatElapsed: (ts: number, now: number) => string,
  copesForLabel?: string,
): string {
  const parts: string[] = [];
  if (state.crossesLineAt == null) parts.push('Past your line');
  else parts.push(`Hits line ${formatCrossesAt(state.crossesLineAt, now, formatClock)}`);
  if (copesForLabel) parts.push(`copes for ${copesForLabel}`);
  else if (state.lastDoneAt == null) parts.push('not done yet');
  else {
    const elapsed = formatElapsed(state.lastDoneAt, now);
    parts.push(/ago$/i.test(elapsed) ? `done ${elapsed}` : `done ${elapsed.toLowerCase()}`);
  }
  return parts.join(' · ');
}

export interface UrgeChartData {
  points: Array<{ x: number; y: number }>;
  dots: Array<{ key: string; x: number; y: number; kind: UrgeHistoryKind }>;
}

/**
 * The urge's level over the last `hours`, with x in hours before now (negative), a point right before and
 * after each event so jumps draw straight, and a dot per check-in, ride-out and log.
 */
export function getUrgeChartData(
  urge: CopingUrge,
  logs: ReadonlyArray<{ id: string; timestamp: number }>,
  cravings: CravingLog[],
  checkIns: readonly UrgeCheckIn[],
  now: number,
  hours: number,
): UrgeChartData {
  const from = now - hours * MS_PER_HOUR;
  const history = getUrgeHistory(urge, logs, cravings, checkIns, Number.POSITIVE_INFINITY).filter(
    entry => entry.ts >= from && entry.ts <= now,
  );
  const ratingTimes = cravings
    .filter(craving => craving.behaviorId === urge.behaviorId)
    .flatMap(craving => craving.ratings.map(rating => rating.ts))
    .filter(ts => ts >= from && ts <= now);
  const eventTimes = [...history.map(entry => entry.ts), ...ratingTimes];
  const times = new Set<number>();
  for (let ts = from; ts <= now; ts += MS_PER_HOUR / 2) times.add(ts);
  times.add(now);
  for (const ts of eventTimes) {
    times.add(Math.max(from, ts - 1));
    times.add(ts);
  }
  const state = getUrgeState(
    urge,
    logs.map(log => log.timestamp),
    cravings,
    checkIns,
    now,
    [...times],
  );
  const levelAt = new Map(state.samples.map(sample => [sample.ts, sample.level]));
  const toX = (ts: number) => (ts - now) / MS_PER_HOUR;
  return {
    points: state.samples.map(sample => ({ x: toX(sample.ts), y: sample.level })),
    dots: history.map(entry => ({ key: entry.key, x: toX(entry.ts), y: levelAt.get(entry.ts) ?? 0, kind: entry.kind })),
  };
}

/** How long an urge takes to build from 0 to 100%: "45 min", "9h 30m", "30h", "3d 4h". */
export function formatBuildTime(hours: number): string {
  if (hours < 48) {
    const minutes = Math.max(1, Math.round(hours * 60));
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (h === 0) return `${m} min`;
    return m === 0 || h >= 10 ? `${h}h` : `${h}h ${m}m`;
  }
  let days = Math.floor(hours / 24);
  let rest = Math.round(hours - days * 24);
  if (rest === 24) {
    days++;
    rest = 0;
  }
  return rest ? `${days}d ${rest}h` : `${days}d`;
}

/** Each urge with its behaviour and state at `now`, most urgent first. Archived behaviours are left out. */
export function getCopingUrgeItems(
  behaviors: BehaviorEntry[],
  urges: readonly CopingUrge[],
  cravings: CravingLog[],
  checkIns: readonly UrgeCheckIn[],
  now: number,
): Array<{ urge: CopingUrge; behavior: BehaviorEntry; state: UrgeState }> {
  const byId = new Map(behaviors.map(behavior => [behavior.id, behavior]));
  const list: Array<{ urge: CopingUrge; behavior: BehaviorEntry; state: UrgeState }> = [];
  for (const urge of urges) {
    const behavior = byId.get(urge.behaviorId);
    if (!behavior || behavior.archivedAt != null) continue;
    const logTimestamps = behavior.logs.map(log => log.timestamp);
    list.push({ urge, behavior, state: getUrgeState(urge, logTimestamps, cravings, checkIns, now) });
  }
  return sortUrges(list);
}
