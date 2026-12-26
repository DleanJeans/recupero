import type {
  HealthBarId,
  HealthBarRates,
  HealthBarState,
  HealthCause,
  HealthCauseKind,
  HealthLogEntry,
  HealthPoint,
  HealthState,
  HealthSunStretch,
  HealthWorkout,
} from '../types/health-bar';
import type { NeedId, NeedPausedRange } from '../types/need';
import { type AdenosineSleep, MAX_AWAKE_GAP_HOURS, NAP_MAX_HOURS } from './adenosine-utils';
import { HEALTH_BAR_IDS, HEALTH_HISTORY_DAYS, MAX_HEALTH } from './health-bar-utils';
import type { NeedRatePoint } from './need-history-utils';
import { getPausedMs } from './need-pause-utils';
import { applyNeedEvent, clampLevel, NEED_LOOKBACK_MS, NEED_UNKNOWN_START_LEVEL, type NeedEvent } from './need-utils';

/**
 * Mind and Body health (REC-96), replayed from the logs, sleeps, sunlight and need levels. Nothing is stored: it runs
 * from the very first entry to now, so health is right from the first day and follows edited logs.
 */

const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 24 * MS_PER_HOUR;
/** Damage is worked out exactly inside each step; the step only sets how often health is clamped and sampled. */
const STEP_MS = 30 * MS_PER_MINUTE;
/** Cardio has a total per day but no times, so a past day's cost lands here (18:00). */
const CARDIO_HOUR = 18;

interface NeedTrackBase {
  id: NeedId;
  bars: readonly HealthBarId[];
  cravingLine: number;
  nudgeLine: number;
  paused: readonly NeedPausedRange[];
}

/** A need whose level comes from refills and check-ins. */
export interface EventNeedTrack extends NeedTrackBase {
  /** Oldest first. */
  events: readonly NeedEvent[];
  /** Learned rates, oldest first, and the rate before the first one. */
  rates: readonly NeedRatePoint[];
  defaultEmptyHours: number;
  /** The rate in use now: the need bar applies it to all the time since the last refill, so health does too. */
  currentEmptyHours?: number;
}

/** Tidiness once it has spots: a weighted average of their levels. */
export interface SpotNeedTrack extends NeedTrackBase {
  spots: ReadonlyArray<{
    weight: number;
    emptyHours: number;
    /** Oldest first. */
    events: ReadonlyArray<{ ts: number; level: number }>;
  }>;
}

export type HealthNeedTrack = EventNeedTrack | SpotNeedTrack;

export interface HealthInput {
  rates: HealthBarRates;
  needs: readonly HealthNeedTrack[];
  /** Not overlapping, oldest first (see `mergeSleeps`). */
  sleeps: readonly AdenosineSleep[];
  targetSleepHours: number;
  /** Oldest first. */
  workouts: readonly HealthWorkout[];
  /** Active Zone Minutes by calendar day ("YYYY-MM-DD"). */
  azmByDay: Readonly<Record<string, number>>;
  /** Time outside in daylight, oldest first. */
  sunlight: readonly HealthSunStretch[];
  giveIns: ReadonlyArray<{ ts: number; name: string }>;
  todayStart: number;
}

// ── Need levels, walked forward in time ──

/** Time spent in each damage band during a step. */
interface LowTime {
  low: number;
  nudge: number;
  empty: number;
}

abstract class NeedWalker {
  lowSince: number | undefined;
  changes: Array<{ ts: number; low: boolean }> = [];
  protected t = Number.NEGATIVE_INFINITY;
  private readonly nudgeLine: number;

  constructor(
    readonly track: HealthNeedTrack,
    private readonly keepChangesFrom: number,
  ) {
    this.nudgeLine = Math.min(track.nudgeLine, track.cravingLine);
  }

  abstract get level(): number | undefined;
  abstract get firstTs(): number | undefined;
  /** Moves on to `to`, adding the time spent low to `out`. */
  abstract walk(to: number, out: LowTime): void;
  /** A copy at the same point in time that carries on with `track` (the same up to there). */
  abstract copyFor(track: HealthNeedTrack, keepChangesFrom: number): NeedWalker;

  /** HP per hour the need costs at its current level; 0 when it isn't low, isn't known or is paused. */
  getRate(rates: HealthBarRates): number {
    const { level } = this;
    if (level == null || level >= this.track.cravingLine || this.isPaused(this.t)) return 0;
    if (level <= 0) return rates.emptyPerHour;
    return level < this.nudgeLine ? rates.nudgePerHour : rates.lowPerHour;
  }

  protected isPaused(ts: number): boolean {
    return this.track.paused.some(range => range.start <= ts && ts < range.end);
  }

  /** The next time a pause starts or ends after `ts`. */
  protected nextPauseEdge(ts: number): number {
    let next = Number.POSITIVE_INFINITY;
    for (const range of this.track.paused) {
      if (range.start > ts) next = Math.min(next, range.start);
      if (range.end > ts) next = Math.min(next, range.end);
    }
    return next;
  }

  /** A stretch of `ms` where the level falls straight from `level` by `perMs`. */
  protected addFall(level: number, perMs: number, from: number, ms: number, out: LowTime): void {
    const timeTo = (line: number) => {
      if (level <= line) return 0;
      return perMs > 0 ? Math.min(ms, (level - line) / perMs) : ms;
    };
    const { cravingLine } = this.track;
    const toLow = level < cravingLine ? 0 : timeTo(cravingLine);
    const toNudge = Math.max(toLow, level < this.nudgeLine ? 0 : timeTo(this.nudgeLine));
    const toEmpty = Math.max(toNudge, timeTo(0));
    out.low += toNudge - toLow;
    out.nudge += toEmpty - toNudge;
    out.empty += ms - toEmpty;
    if (toLow < ms) this.setLow(true, from + toLow);
  }

  protected setLow(low: boolean, ts: number): void {
    if (low === (this.lowSince != null)) return;
    this.lowSince = low ? ts : undefined;
    if (ts >= this.keepChangesFrom) this.changes.push({ ts, low });
  }
}

class EventNeedWalker extends NeedWalker {
  level: number | undefined;
  private index = 0;
  private rateIndex = -1;
  private lastEventTs = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly events: EventNeedTrack,
    keepChangesFrom: number,
  ) {
    super(events, keepChangesFrom);
  }

  get firstTs(): number | undefined {
    return this.events.events[0]?.ts;
  }

  copyFor(track: HealthNeedTrack, keepChangesFrom: number): NeedWalker {
    const { level, index, rateIndex, lastEventTs, lowSince, t } = this;
    return Object.assign(new EventNeedWalker(track as EventNeedTrack, keepChangesFrom), {
      level,
      index,
      rateIndex,
      lastEventTs,
      lowSince,
      t,
    });
  }

  walk(to: number, out: LowTime): void {
    const { events } = this.events;
    while (this.index < events.length && events[this.index].ts <= to) {
      const event = events[this.index++];
      this.fall(event.ts, out);
      const level = applyNeedEvent(this.level ?? NEED_UNKNOWN_START_LEVEL, event);
      this.level = level;
      this.lastEventTs = event.ts;
      if (!this.isPaused(event.ts)) this.setLow(level < this.track.cravingLine, event.ts);
    }
    this.fall(to, out);
  }

  /** Lets the level fall from where the walk is to `to`, at the rate learned by then. */
  private fall(to: number, out: LowTime): void {
    const { rates, defaultEmptyHours, currentEmptyHours, events } = this.events;
    const { paused } = this.events;
    const lastTs = events[events.length - 1]?.ts;
    while (this.t < to) {
      if (this.level == null) {
        this.t = to;
        return;
      }
      // Same as the need bars: with nothing logged for days the level is unknown, so it stops hurting.
      const known = this.lastEventTs + NEED_LOOKBACK_MS + getPausedMs(paused, this.lastEventTs, this.t);
      const isPaused = this.isPaused(this.t);
      if (!isPaused && this.t >= known) {
        this.level = undefined;
        this.setLow(false, this.t);
        continue;
      }
      while (this.rateIndex + 1 < rates.length && rates[this.rateIndex + 1].ts <= this.t) this.rateIndex++;
      const nextRate = rates[this.rateIndex + 1]?.ts ?? Number.POSITIVE_INFINITY;
      const next = Math.min(to, nextRate, this.nextPauseEdge(this.t), isPaused ? to : known);
      const ms = next - this.t;
      if (isPaused) this.setLow(false, this.t);
      else {
        const learned = this.rateIndex >= 0 ? rates[this.rateIndex].emptyHours : defaultEmptyHours;
        const emptyHours = this.lastEventTs === lastTs ? (currentEmptyHours ?? learned) : learned;
        const perMs = 100 / (emptyHours * MS_PER_HOUR);
        this.addFall(this.level, perMs, this.t, ms, out);
        this.level = clampLevel(this.level - perMs * ms);
      }
      this.t = next;
    }
  }
}

class SpotNeedWalker extends NeedWalker {
  level: number | undefined;
  private readonly times: number[];
  private index = 0;
  private readonly spotIndex: number[];

  constructor(
    private readonly tidiness: SpotNeedTrack,
    keepChangesFrom: number,
  ) {
    super(tidiness, keepChangesFrom);
    this.times = [...new Set(tidiness.spots.flatMap(spot => spot.events.map(event => event.ts)))].sort((a, b) => a - b);
    this.spotIndex = tidiness.spots.map(() => -1);
  }

  get firstTs(): number | undefined {
    return this.times[0];
  }

  copyFor(track: HealthNeedTrack, keepChangesFrom: number): NeedWalker {
    const { level, index, spotIndex, lowSince, t } = this;
    return Object.assign(new SpotNeedWalker(track as SpotNeedTrack, keepChangesFrom), {
      level,
      index,
      spotIndex: [...spotIndex],
      lowSince,
      t,
    });
  }

  walk(to: number, out: LowTime): void {
    while (this.index < this.times.length && this.times[this.index] <= to) {
      const ts = this.times[this.index++];
      this.fall(ts, out);
      this.tidiness.spots.forEach((spot, i) => {
        while (spot.events[this.spotIndex[i] + 1]?.ts <= ts) this.spotIndex[i]++;
      });
      this.level = this.levelAt(ts);
      if (this.level != null && !this.isPaused(ts)) this.setLow(this.level < this.track.cravingLine, ts);
    }
    this.fall(to, out);
  }

  /** Weighted level at `ts`, from each spot's latest event so far. */
  private levelAt(ts: number): number | undefined {
    let weight = 0;
    let sum = 0;
    this.tidiness.spots.forEach((spot, i) => {
      const event = spot.events[this.spotIndex[i]];
      if (!event) return;
      const ms = ts - event.ts - getPausedMs(this.tidiness.paused, event.ts, ts);
      weight += spot.weight;
      sum += spot.weight * clampLevel(event.level - (100 * ms) / (spot.emptyHours * MS_PER_HOUR));
    });
    return weight > 0 ? sum / weight : undefined;
  }

  private fall(to: number, out: LowTime): void {
    while (this.t < to) {
      if (this.level == null) {
        this.t = to;
        return;
      }
      const next = Math.min(to, this.nextPauseEdge(this.t));
      const ms = next - this.t;
      if (this.isPaused(this.t)) this.setLow(false, this.t);
      else {
        const end = this.levelAt(next) ?? this.level;
        this.addFall(this.level, Math.max(0, this.level - end) / ms, this.t, ms, out);
        this.level = end;
      }
      this.t = next;
    }
  }
}

// ── The replay ──

interface Change {
  bar: HealthBarId;
  amount: number;
  key: string;
  kind: HealthCauseKind;
  needId?: NeedId;
  name?: string;
  minutes?: number;
}

/** One-off Body damage: a workout, or a day's Cardio. */
interface Effort {
  ts: number;
  kind: 'workout' | 'cardio';
  /** Happened at no known time today: not part of the last hour's loss. */
  untimed?: boolean;
  key: string;
  name: string;
  minutes: number;
}

function getCalendarDay(ts: number): string {
  const date = new Date(ts);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** Workouts and each day's Cardio. Zone minutes have no times, so the day's workout minutes are taken off them. */
function getEfforts({ workouts, azmByDay }: Pick<HealthInput, 'workouts' | 'azmByDay'>, now: number): Effort[] {
  const efforts: Effort[] = [];
  const workoutMinutes = new Map<string, number>();
  for (const workout of workouts) {
    if (workout.end > now) continue;
    const day = getCalendarDay(workout.start);
    workoutMinutes.set(day, (workoutMinutes.get(day) ?? 0) + workout.minutes);
    efforts.push({
      ts: workout.end,
      kind: 'workout',
      key: `workout:${workout.id}`,
      name: workout.name,
      minutes: workout.minutes,
    });
  }
  const today = getCalendarDay(now);
  for (const [day, azm] of Object.entries(azmByDay)) {
    const minutes = azm - (workoutMinutes.get(day) ?? 0);
    if (minutes <= 0 || day > today) continue;
    const [year, month, date] = day.split('-').map(Number);
    const ts = Math.min(now, new Date(year, month - 1, date, CARDIO_HOUR).getTime());
    if (Number.isNaN(ts)) continue;
    // Today's minutes so far have no time until 6 PM.
    const untimed = day === today && ts === now;
    efforts.push({ ts, kind: 'cardio', key: `cardio:${day}`, name: 'Cardio', minutes, untimed });
  }
  return efforts.sort((a, b) => a.ts - b.ts);
}

/** Share of the workout cost a main sleep pays back. */
export function getPaybackPct(asleepHours: number, targetHours: number, rates: HealthBarRates): number {
  // Rounded to the minute, so 7h 59m 40s of a 8 h target isn't short.
  const short = targetHours - Math.round(asleepHours * 60) / 60;
  if (short <= 1 / 60) return rates.paybackFullPct;
  return short <= 1 ? rates.paybackNearPct : rates.paybackShortPct;
}

/** Everything the replay carries from step to step. */
interface ReplayState {
  t: number;
  hp: Record<HealthBarId, number>;
  /** Hours missing from last night's sleep target, less what you slept since. Each night starts it over. */
  shortHours: number;
  sleepHealLeft: number;
  lastSleepEnd?: number;
  /** End of the latest sleep that wasn't a nap. */
  lastNightEnd?: number;
  /** When `shortHours` was last started over, once a day. */
  chargedAt?: number;
  /** The latest sleep that didn't start a new day, and when it ended. It is part of the next night if that is close. */
  early?: { hours: number; ts: number };
  pending: HealthState['pending'];
  sleepIndex: number;
  effortIndex: number;
  sunIndex: number;
  sunUsed: Map<number, number>;
  points: HealthPoint[];
}

/** The replay as it stood a couple of days ago, so a new log or the next minute doesn't start over from the first entry. */
export interface HealthCheckpoint {
  /** Hash of everything the replay had read by then. A changed old log gives another key, and the replay starts over. */
  key: number;
  startedAt: number;
  state: ReplayState;
  walkers: NeedWalker[];
}

/** A sleep that ends this long after the last night was counted is a new night; before that it makes up for a short one. */
const NEW_DAY_MS = 16 * MS_PER_HOUR;
/** Awake this long after a night's sleep means the next night was skipped or was only a nap. */
const MISSED_NIGHT_MS = 24 * MS_PER_HOUR;
/** Awake no longer than this between two sleeps makes them one night (e.g. a night broken in two). */
const SAME_NIGHT_GAP_MS = 3 * MS_PER_HOUR;
/** A night without a main sleep counts the naps of this long before it. */
const NAP_NIGHT_MS = 12 * MS_PER_HOUR;

const CHECKPOINT_AGE_MS = 2 * MS_PER_DAY;

const copyState = (state: ReplayState): ReplayState => ({
  ...state,
  hp: { ...state.hp },
  sunUsed: new Map(state.sunUsed),
  points: [...state.points],
});

function mix(hash: number, value: number | undefined): number {
  const x = value ?? -1;
  return Math.imul(Math.imul(hash ^ ((x % 4_294_967_296) | 0), 16_777_619) ^ ((x % 1) * 1e6), 16_777_619) >>> 0;
}

function mixText(hash: number, text: string): number {
  let next = hash;
  for (let i = 0; i < text.length; i++) next = Math.imul(next ^ text.charCodeAt(i), 16_777_619) >>> 0;
  return next;
}

/** Hash of the part of the input that had an effect by `ts`. */
function getInputKey(input: HealthInput, tracks: readonly HealthNeedTrack[], efforts: readonly Effort[], ts: number) {
  let hash = mixText(2_166_136_261, JSON.stringify([input.rates, input.targetSleepHours]));
  for (const track of tracks) {
    hash = mixText(hash, `${track.id}|${track.bars.join()}`);
    hash = mix(mix(hash, track.cravingLine), track.nudgeLine);
    for (const range of track.paused) {
      if (range.start <= ts) hash = mix(mix(hash, range.start), Math.min(range.end, ts));
    }
    if ('spots' in track) {
      for (const spot of track.spots) {
        hash = mix(mix(hash, spot.weight), spot.emptyHours);
        for (const event of spot.events) if (event.ts <= ts) hash = mix(mix(hash, event.ts), event.level);
      }
      continue;
    }
    hash = mix(hash, track.defaultEmptyHours);
    const last = track.events[track.events.length - 1];
    if (last && last.ts <= ts) hash = mix(hash, track.currentEmptyHours ?? 0);
    for (const rate of track.rates) if (rate.ts <= ts) hash = mix(mix(hash, rate.ts), rate.emptyHours);
    for (const event of track.events) {
      if (event.ts <= ts) hash = mix(mix(hash, event.ts), event.kind === 'add' ? event.amount : event.level + 1000);
    }
  }
  for (const sleep of input.sleeps) {
    if (sleep.start <= ts) hash = mix(mix(mix(hash, sleep.start), sleep.end), sleep.asleepHours);
  }
  for (const effort of efforts) if (effort.ts <= ts) hash = mix(mix(hash, effort.ts), effort.minutes);
  for (const sun of input.sunlight) if (sun.start <= ts) hash = mix(mix(hash, sun.start), sun.end);
  return hash;
}

/** Walks health forward from the first entry (or a checkpoint) to `now`, a stretch at a time. */
export class HealthReplay {
  /** Today's Cardio with no time, left out of the last hour's loss. */
  private untimedCost = 0;
  /** For the next replay. Undefined until the walk has passed it. */
  checkpoint: HealthCheckpoint | undefined;
  private readonly walkers: NeedWalker[];
  private readonly sleeps: readonly AdenosineSleep[];
  private readonly efforts: readonly Effort[];
  private readonly state: ReplayState;
  private readonly startedAt: number | undefined;
  private readonly checkpointAt: number;
  private readonly historyStart: number;
  private readonly atTodayStart: Record<HealthBarId, number>;
  private readonly anHourAgo: Record<HealthBarId, number>;
  private readonly today: Record<HealthBarId, Map<string, HealthCause>> = { mind: new Map(), body: new Map() };
  private readonly log: HealthLogEntry[] = [];
  private changes: Change[] = [];

  constructor(
    private readonly input: HealthInput,
    private readonly now: number,
    from?: HealthCheckpoint,
  ) {
    const { todayStart } = input;
    this.historyStart = now - HEALTH_HISTORY_DAYS * MS_PER_DAY;
    this.checkpointAt = todayStart - CHECKPOINT_AGE_MS;
    this.sleeps = input.sleeps.filter(sleep => sleep.end <= now);
    this.efforts = getEfforts(input, now);
    const tracks = input.needs.filter(track => track.bars.length > 0);
    const usable =
      from != null &&
      from.state.t <= this.checkpointAt &&
      from.key === getInputKey(input, tracks, this.efforts, from.state.t);
    if (from && usable) {
      this.checkpoint = from;
      this.startedAt = from.startedAt;
      this.state = copyState(from.state);
      this.walkers = tracks.map((track, i) => from.walkers[i].copyFor(track, todayStart));
    } else {
      this.walkers = tracks.map(track =>
        'spots' in track ? new SpotNeedWalker(track, todayStart) : new EventNeedWalker(track, todayStart),
      );
      const starts = [
        ...this.walkers.map(walker => walker.firstTs),
        this.sleeps[0]?.start,
        this.efforts[0]?.ts,
        input.sunlight[0]?.start,
      ].filter((ts): ts is number => ts != null && ts < now);
      this.startedAt = starts.length > 0 ? Math.min(...starts) : undefined;
      this.state = {
        t: this.startedAt ?? now,
        hp: { mind: MAX_HEALTH, body: MAX_HEALTH },
        shortHours: 0,
        sleepHealLeft: input.targetSleepHours,
        pending: undefined,
        sleepIndex: 0,
        effortIndex: 0,
        sunIndex: 0,
        sunUsed: new Map(),
        points: [],
      };
    }
    this.atTodayStart = { ...this.state.hp };
    this.anHourAgo = { ...this.state.hp };
  }

  get done(): boolean {
    return this.state.t >= this.now;
  }

  /** Replays up to `steps` more steps (half an hour each at most). */
  advance(steps = Number.POSITIVE_INFINITY): void {
    for (let i = 0; i < steps && !this.done; i++) this.step();
  }

  private step(): void {
    const { input, now, state, sleeps, efforts } = this;
    const { rates, targetSleepHours, todayStart, sunlight } = input;
    const { t } = state;
    if (t === this.checkpointAt && this.startedAt != null) this.saveCheckpoint(this.startedAt);
    if (t <= todayStart) Object.assign(this.atTodayStart, state.hp);
    if (t <= now - MS_PER_HOUR) Object.assign(this.anHourAgo, state.hp);

    while (state.sleepIndex < sleeps.length && sleeps[state.sleepIndex].end <= t) state.sleepIndex++;
    const sleep: AdenosineSleep | undefined = sleeps[state.sleepIndex];
    const asleep = sleep != null && sleep.start <= t;
    let next = Math.min(now, Math.floor(t / STEP_MS) * STEP_MS + STEP_MS);
    if (sleep) next = Math.min(next, asleep ? sleep.end : sleep.start);
    for (const edge of [this.checkpointAt, todayStart, now - MS_PER_HOUR]) if (t < edge) next = Math.min(next, edge);
    const isNap = sleep != null && sleep.end - sleep.start < NAP_MAX_HOURS * MS_PER_HOUR;

    if (asleep && !isNap && t === sleep.start && this.isNewDay(sleep.end)) state.sleepHealLeft = targetSleepHours;
    // Awake for days without a logged sleep means it wasn't logged, not that you never slept.
    if (!asleep && state.lastSleepEnd != null && t - state.lastSleepEnd > MAX_AWAKE_GAP_HOURS * MS_PER_HOUR) {
      state.shortHours = 0;
      state.lastNightEnd = undefined;
      state.chargedAt = undefined;
    }
    const missedNightAt = this.getMissedNightAt();
    if (!asleep && t >= missedNightAt) {
      this.startDay(t, this.getEarlyHours(t, NAP_NIGHT_MS));
      state.sleepHealLeft = targetSleepHours;
    } else if (!asleep) next = Math.min(next, missedNightAt);
    const hours = (next - t) / MS_PER_HOUR;

    const lowMs = this.walkNeeds(next, asleep);
    if (asleep) {
      const share = sleep.asleepHours / ((sleep.end - sleep.start) / MS_PER_HOUR);
      const asleepHours = hours * share;
      const healed = Math.min(asleepHours, state.sleepHealLeft);
      state.sleepHealLeft -= healed;
      const kind = isNap ? 'nap' : 'asleep';
      this.add({ key: kind, kind, amount: healed * rates.asleepPerHour, minutes: asleepHours * 60 });
    } else if (state.shortHours > 0) {
      this.add({ key: 'shortSleep', kind: 'shortSleep', amount: -state.shortHours * rates.debtPerHour * hours });
    } else {
      for (const bar of HEALTH_BAR_IDS) {
        const calmHours = hours - lowMs[bar] / MS_PER_HOUR;
        this.add({ key: 'calm', kind: 'calm', amount: calmHours * rates.calmPerHour }, [bar]);
      }
    }

    while (state.sunIndex < sunlight.length && sunlight[state.sunIndex].end <= t) state.sunIndex++;
    for (let i = state.sunIndex; i < sunlight.length && sunlight[i].start < next; i++) {
      const stretch = sunlight[i];
      const minutes = Math.max(0, Math.min(next, stretch.end) - Math.max(t, stretch.start)) / MS_PER_MINUTE;
      const used = state.sunUsed.get(stretch.day) ?? 0;
      const amount = Math.min(minutes * rates.sunPerMinute, Math.max(0, rates.sunDailyMax - used));
      state.sunUsed.set(stretch.day, used + amount);
      this.add({ key: 'sunlight', kind: 'sunlight', amount, minutes });
    }

    while (state.effortIndex < efforts.length && efforts[state.effortIndex].ts <= next) {
      this.addEffort(efforts[state.effortIndex++]);
    }
    if (asleep && next === sleep.end) this.wake(sleep, isNap);

    this.applyChanges(t >= todayStart);
    state.t = next;
    if (next >= this.historyStart && (next % MS_PER_HOUR === 0 || next === now)) {
      state.points.push({ ts: next, mind: state.hp.mind, body: state.hp.body });
    }
  }

  private saveCheckpoint(startedAt: number): void {
    const { state, walkers } = this;
    const tracks = walkers.map(walker => walker.track);
    this.checkpoint = {
      key: getInputKey(this.input, tracks, this.efforts, state.t),
      startedAt,
      state: copyState(state),
      walkers: walkers.map(walker => walker.copyFor(walker.track, this.input.todayStart)),
    };
  }

  /** Moves every need's level on to `to`; returns how long each bar had a low need. */
  private walkNeeds(to: number, asleep: boolean): Record<HealthBarId, number> {
    const { rates } = this.input;
    const lowMs: Record<HealthBarId, number> = { mind: 0, body: 0 };
    for (const walker of this.walkers) {
      const time: LowTime = { low: 0, nudge: 0, empty: 0 };
      walker.walk(to, time);
      const total = time.low + time.nudge + time.empty;
      if (asleep || total === 0) continue;
      const { id, bars } = walker.track;
      for (const bar of bars) lowMs[bar] = Math.max(lowMs[bar], total);
      const damage =
        (time.low * rates.lowPerHour + time.nudge * rates.nudgePerHour + time.empty * rates.emptyPerHour) / MS_PER_HOUR;
      this.add({ key: `need:${id}`, kind: 'need', needId: id, amount: -damage }, bars);
    }
    return lowMs;
  }

  private addEffort({ ts, kind, key, name, minutes, untimed }: Effort): void {
    const { rates, todayStart } = this.input;
    const { pending } = this.state;
    const cost = Math.min(rates.workoutMax, minutes * rates.workoutPerMinute);
    this.add({ key, kind, name, minutes, amount: -cost }, ['body']);
    this.state.pending = {
      cost: (pending?.cost ?? 0) + cost,
      name: pending ? pending.name : name,
      minutes: (pending?.minutes ?? 0) + minutes,
      count: (pending?.count ?? 0) + 1,
    };
    if (untimed) this.untimedCost += cost;
    if (ts >= todayStart) this.log.push({ key, ts, kind, bars: ['body'], name, minutes, amount: -cost, untimed });
  }

  private isNewDay(sleepEnd: number): boolean {
    const { chargedAt } = this.state;
    return chargedAt == null || sleepEnd - chargedAt >= NEW_DAY_MS;
  }

  /** When you have been up for a day since the last night, or since the last day that was charged. */
  private getMissedNightAt(): number {
    const { lastNightEnd, chargedAt } = this.state;
    if (lastNightEnd == null) return Number.POSITIVE_INFINITY;
    return Math.max(lastNightEnd, chargedAt ?? lastNightEnd) + MISSED_NIGHT_MS;
  }

  /** Hours of the early sleep, if it ended at most `withinMs` before `ts`. */
  private getEarlyHours(ts: number, withinMs: number): number {
    const { early } = this.state;
    return early && ts - early.ts <= withinMs ? early.hours : 0;
  }

  /** Starts over with a night of `slept` hours. Nothing is kept from the nights before. */
  private startDay(ts: number, slept: number): void {
    const { state } = this;
    const { rates, targetSleepHours } = this.input;
    state.shortHours = Math.max(0, Math.min(rates.debtMaxHours, targetSleepHours - slept));
    state.early = undefined;
    state.chargedAt = ts;
  }

  /** The end of a sleep: a new night sets how short you slept, any other sleep that day makes up for it.
   *  A main sleep pays the waiting workouts back. */
  private wake(sleep: AdenosineSleep, isNap: boolean): void {
    const { state } = this;
    const { rates, targetSleepHours, todayStart } = this.input;
    let paid = 0;
    const slept = sleep.asleepHours + this.getEarlyHours(sleep.start, SAME_NIGHT_GAP_MS);
    if (!isNap && this.isNewDay(sleep.end)) this.startDay(sleep.end, slept);
    else {
      state.early = { hours: slept, ts: sleep.end };
      state.shortHours -= sleep.asleepHours;
    }
    if (!isNap) {
      state.lastNightEnd = sleep.end;
      if (state.pending) paid = (state.pending.cost * getPaybackPct(sleep.asleepHours, targetSleepHours, rates)) / 100;
      state.pending = undefined;
      this.add({ key: 'payback', kind: 'payback', amount: paid }, ['body']);
    }
    // Under a minute short is rounding, not short.
    if (state.shortHours < 1 / 60) state.shortHours = 0;
    state.lastSleepEnd = sleep.end;
    if (sleep.end < todayStart) return;
    const kind = isNap ? 'nap' : 'woke';
    const entry = { ts: sleep.end, kind, minutes: sleep.asleepHours * 60, shortHours: state.shortHours } as const;
    this.log.push({ ...entry, key: `${kind}:mind:${sleep.end}`, bars: ['mind'] });
    this.log.push({ ...entry, key: `${kind}:body:${sleep.end}`, bars: ['body'], amount: paid || undefined });
  }

  private add(change: Omit<Change, 'bar'>, bars: readonly HealthBarId[] = HEALTH_BAR_IDS): void {
    if (change.amount !== 0) for (const bar of bars) this.changes.push({ ...change, bar });
  }

  /** Applies the step's changes. What would go past full or below 0 is cut evenly, so causes add up to the change. */
  private applyChanges(isToday: boolean): void {
    const { hp } = this.state;
    for (const bar of HEALTH_BAR_IDS) {
      let heal = 0;
      let damage = 0;
      for (const change of this.changes) {
        if (change.bar !== bar) continue;
        if (change.amount > 0) heal += change.amount;
        else damage -= change.amount;
      }
      const next = hp[bar] + heal - damage;
      const healShare = next > MAX_HEALTH && heal > 0 ? (heal - (next - MAX_HEALTH)) / heal : 1;
      const damageShare = next < 0 && damage > 0 ? (damage + next) / damage : 1;
      hp[bar] = Math.max(0, Math.min(MAX_HEALTH, next));
      if (!isToday) continue;
      for (const change of this.changes) {
        if (change.bar !== bar) continue;
        const { key, kind, needId, name } = change;
        const cause = this.today[bar].get(key) ?? { key, kind, needId, name, amount: 0 };
        cause.amount += change.amount * (change.amount > 0 ? healShare : damageShare);
        if (change.minutes != null) cause.minutes = (cause.minutes ?? 0) + change.minutes;
        this.today[bar].set(key, cause);
      }
    }
    this.changes = [];
  }

  /** The result. Only right once `done`. */
  getState(): HealthState {
    const { input, now, historyStart, state } = this;
    const giveIns = input.giveIns.filter(giveIn => giveIn.ts >= historyStart && giveIn.ts <= now);
    return {
      mind: this.getBar('mind'),
      body: this.getBar('body'),
      shortHours: state.shortHours,
      pending: state.pending,
      points: state.points.filter(point => point.ts >= historyStart),
      log: this.getLog(giveIns),
      marks: {
        giveIns: giveIns.map(giveIn => giveIn.ts),
        workouts: input.workouts.filter(item => item.end >= historyStart && item.end <= now).map(item => item.end),
      },
      startedAt: this.startedAt,
    };
  }

  private getBar(bar: HealthBarId): HealthBarState {
    const { rates } = this.input;
    const { hp, shortHours } = this.state;
    const low = this.walkers
      .filter(walker => walker.track.bars.includes(bar))
      .map(walker => ({ needId: walker.track.id, since: walker.lowSince ?? this.now, perHour: walker.getRate(rates) }))
      .filter(item => item.perHour > 0)
      .sort((a, b) => b.perHour - a.perHour || a.since - b.since);
    const damage = low.reduce((sum, item) => sum + item.perHour, 0) + shortHours * rates.debtPerHour;
    return {
      hp: hp[bar],
      lostLastHour: Math.max(0, this.anHourAgo[bar] - hp[bar] - (bar === 'body' ? this.untimedCost : 0)),
      todayChange: hp[bar] - this.atTodayStart[bar],
      ratePerHour: damage > 0 ? -damage : rates.calmPerHour,
      low,
      causes: [...this.today[bar].values()]
        .filter(cause => Math.abs(cause.amount) >= 0.5)
        .sort((a, b) => b.amount - a.amount),
    };
  }

  /** Today's events, newest first. */
  private getLog(giveIns: HealthInput['giveIns']): HealthLogEntry[] {
    const { now } = this;
    const { todayStart, sunlight, rates } = this.input;
    const log = [...this.log];
    for (const walker of this.walkers) {
      const { id, bars } = walker.track;
      for (const { ts, low } of walker.changes) {
        const kind = low ? 'needLow' : 'needBack';
        const rate = low ? -rates.lowPerHour : undefined;
        log.push({ key: `${kind}:${id}:${ts}`, ts, kind, bars, needId: id, rate });
      }
    }
    for (const stretch of sunlight) {
      if (stretch.start < todayStart || stretch.start >= now) continue;
      const end = Math.min(now, stretch.end);
      const minutes = (end - stretch.start) / MS_PER_MINUTE;
      if (minutes >= 1)
        log.push({ key: `sun:${stretch.start}`, ts: end, kind: 'sunlight', bars: HEALTH_BAR_IDS, minutes });
    }
    for (const { ts, name } of giveIns) {
      if (ts >= todayStart) log.push({ key: `gaveIn:${name}:${ts}`, ts, kind: 'gaveIn', bars: HEALTH_BAR_IDS, name });
    }
    return log.sort((a, b) => b.ts - a.ts);
  }
}

/** Health now, over the last month and today, in one go. */
export function computeHealth(input: HealthInput, now: number, from?: HealthCheckpoint): HealthState {
  const replay = new HealthReplay(input, now, from);
  replay.advance();
  return replay.getState();
}
