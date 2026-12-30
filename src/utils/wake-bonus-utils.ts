import type { BehaviorEntry, LogEntry } from '../types/behavior';
import type { NeedConfig } from '../types/need';
import { type AdenosineSleep, getAdenosineSleeps, MAX_AWAKE_GAP_HOURS, NAP_MAX_HOURS } from './adenosine-utils';
import { getLogEndTimestamp, getLogStartTimestamp } from './log-utils';

/**
 * Wake-up bonus (REC-22): logs earn more XP soon after waking and less the longer you stay up.
 * It runs on an "awake clock" (hours): a full night's sleep sets it to 0, a short night starts it at the
 * hours of sleep you missed, and a nap pauses it and winds it back a little.
 */
export interface WakeBonusSettings {
  enabled: boolean;
  /** Hours after waking that keep the full ×2. */
  plateauHours: number;
  /** Sleep that restores the full ×2. Each hour short counts as an hour already awake. */
  targetSleepHours: number;
}

export const DEFAULT_WAKE_BONUS_SETTINGS: WakeBonusSettings = {
  enabled: true,
  plateauHours: 1,
  targetSleepHours: 8,
};

export const WAKE_PLATEAU_CHOICES: readonly number[] = [1, 2];
export const WAKE_TARGET_SLEEP_CHOICES: readonly number[] = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];

export const WAKE_START_MULTIPLIER = 2;
/** Multiplier at `WAKE_DAY_HOURS` awake. */
export const WAKE_DAY_END_MULTIPLIER = 0.5;
export const WAKE_DAY_HOURS = 16;
/** Staying up past a normal day keeps fading to this floor at `WAKE_FLOOR_HOURS`. */
export const WAKE_FLOOR_MULTIPLIER = 0.1;
export const WAKE_FLOOR_HOURS = 24;
/** The multiplier moves in steps of this size. */
export const WAKE_STEP = 0.05;
/** A nap shorter than this is ignored. */
export const NAP_MIN_MINUTES = 10;
/** A nap winds the clock back by this share of its length... */
export const NAP_REWIND_SHARE = 0.5;
/** ...but never more than this. */
export const NAP_REWIND_MAX_HOURS = 1;
/** Sleeps closer than this are one night (wearables sometimes split a night in two). */
export const MERGE_GAP_MS = 60 * 60 * 1000;
/** Timed logs average the multiplier over samples this far apart. */
const SAMPLE_MS = 5 * 60 * 1000;
const MS_PER_HOUR = 60 * 60 * 1000;

function roundStep(value: number): number {
  return Math.round(value / WAKE_STEP) * WAKE_STEP;
}

/** Multiplier for `awakeHours` on the awake clock: plateau, then a geometric fade to ×0.5 at 16h and ×0.1 at 24h. */
export function getWakeMultiplierAt(
  awakeHours: number,
  plateauHours = DEFAULT_WAKE_BONUS_SETTINGS.plateauHours,
): number {
  const e = Math.max(0, awakeHours);
  const plateau = Math.min(Math.max(0, plateauHours), WAKE_DAY_HOURS - 1);
  let value: number;
  if (e <= plateau) value = WAKE_START_MULTIPLIER;
  else if (e <= WAKE_DAY_HOURS)
    value =
      WAKE_START_MULTIPLIER *
      (WAKE_DAY_END_MULTIPLIER / WAKE_START_MULTIPLIER) ** ((e - plateau) / (WAKE_DAY_HOURS - plateau));
  else if (e < WAKE_FLOOR_HOURS)
    value =
      WAKE_DAY_END_MULTIPLIER *
      (WAKE_FLOOR_MULTIPLIER / WAKE_DAY_END_MULTIPLIER) ** ((e - WAKE_DAY_HOURS) / (WAKE_FLOOR_HOURS - WAKE_DAY_HOURS));
  else value = WAKE_FLOOR_MULTIPLIER;
  return Math.max(WAKE_FLOOR_MULTIPLIER, Number(roundStep(value).toFixed(2)));
}

/** Hours on the awake clock until the multiplier next drops a step. Undefined at the floor. */
export function getHoursToNextStep(awakeHours: number, plateauHours: number): number | undefined {
  const current = getWakeMultiplierAt(awakeHours, plateauHours);
  if (current <= WAKE_FLOOR_MULTIPLIER) return undefined;
  // Fine search is cheap: the curve is at most a day long.
  for (let h = Math.max(awakeHours, 0) + 1 / 60; h <= WAKE_FLOOR_HOURS + 1; h += 1 / 60) {
    if (getWakeMultiplierAt(h, plateauHours) < current) return h - awakeHours;
  }
  return undefined;
}

export type WakeAnchorKind = 'sleep' | 'nap';

/** The end of a sleep or nap, with the awake clock's value at that moment. */
export interface WakeAnchor {
  kind: WakeAnchorKind;
  start: number;
  end: number;
  asleepHours: number;
  /** Awake clock (hours) on waking. */
  clock: number;
  /** Nap: hours the clock was wound back. Sleep: hours short of the target. */
  adjustHours: number;
  /** Times awake in the middle of this sleep. */
  gaps?: SleepGap[];
}

export interface WakeIndex {
  anchors: WakeAnchor[];
  /** Behaviours whose logs are sleep: they never get the bonus. */
  sleepBehaviorIds: ReadonlySet<string>;
  settings: WakeBonusSettings;
  /** Day cut-off hour, for XP that goes by a day's total hours (see `earnsByHoursTarget`). */
  dayCutoffHour?: number;
}

/** Time awake between two sleeps counted as one night. */
export interface SleepGap {
  start: number;
  end: number;
  /** Hours asleep before getting up. */
  asleepBefore: number;
}

export type MergedSleep = AdenosineSleep & { gaps?: SleepGap[] };

/** Merges overlapping or close sleeps into one, oldest first. */
export function mergeSleeps(sleeps: readonly AdenosineSleep[]): MergedSleep[] {
  const out: MergedSleep[] = [];
  for (const sleep of [...sleeps].sort((a, b) => a.start - b.start)) {
    const last = out[out.length - 1];
    if (last && sleep.start - last.end <= MERGE_GAP_MS) {
      // Overlap (a manual log and a Fitbit log of one night) counts once; a split night adds up.
      const overlap = Math.max(0, Math.min(last.end, sleep.end) - sleep.start) / MS_PER_HOUR;
      const sleepHours = (sleep.end - sleep.start) / MS_PER_HOUR;
      const extra = sleepHours > 0 ? sleep.asleepHours * Math.max(0, 1 - overlap / sleepHours) : 0;
      const gaps =
        sleep.start > last.end
          ? [...(last.gaps ?? []), { start: last.end, end: sleep.start, asleepBefore: last.asleepHours }]
          : last.gaps;
      const end = Math.max(last.end, sleep.end);
      out[out.length - 1] = { ...last, end, asleepHours: last.asleepHours + extra, gaps };
    } else out.push({ ...sleep });
  }
  return out;
}

/** Builds the awake clock's anchors from sleeps (any order). */
export function buildWakeAnchors(sleeps: readonly AdenosineSleep[], settings: WakeBonusSettings): WakeAnchor[] {
  const anchors: WakeAnchor[] = [];
  for (const sleep of mergeSleeps(sleeps)) {
    const lengthHours = (sleep.end - sleep.start) / MS_PER_HOUR;
    if (lengthHours >= NAP_MAX_HOURS) {
      const short = Math.max(0, settings.targetSleepHours - sleep.asleepHours);
      anchors.push({
        kind: 'sleep',
        start: sleep.start,
        end: sleep.end,
        asleepHours: sleep.asleepHours,
        clock: short,
        adjustHours: short,
        gaps: sleep.gaps,
      });
      continue;
    }
    if (lengthHours * 60 < NAP_MIN_MINUTES) continue;
    const prev = anchors[anchors.length - 1];
    // A nap only matters on a clock that is running.
    if (!prev || sleep.start - prev.end > MAX_AWAKE_GAP_HOURS * MS_PER_HOUR) continue;
    const before = prev.clock + Math.max(0, sleep.start - prev.end) / MS_PER_HOUR;
    const rewind = Math.min(NAP_REWIND_MAX_HOURS, NAP_REWIND_SHARE * sleep.asleepHours);
    anchors.push({
      kind: 'nap',
      start: sleep.start,
      end: sleep.end,
      asleepHours: sleep.asleepHours,
      clock: Math.max(0, before - rewind),
      adjustHours: Math.min(before, rewind),
    });
  }
  return anchors;
}

export function buildWakeIndex(
  behaviors: readonly BehaviorEntry[],
  energy: Pick<NeedConfig, 'refills' | 'categoryRefills'>,
  settings: WakeBonusSettings,
  dayCutoffHour = 0,
): WakeIndex {
  const sleeps = getAdenosineSleeps(behaviors as BehaviorEntry[], energy, Number.NEGATIVE_INFINITY, true);
  return {
    anchors: buildWakeAnchors(sleeps, settings),
    sleepBehaviorIds: new Set(sleeps.map(sleep => sleep.behaviorId)),
    settings,
    dayCutoffHour,
  };
}

/** Index of the last anchor that ended at or before `ts`, or -1. */
function lastAnchorBefore(anchors: readonly WakeAnchor[], ts: number): number {
  let lo = 0;
  let hi = anchors.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (anchors[mid].end <= ts) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return found;
}

export interface WakeState {
  anchor: WakeAnchor;
  /** Hours on the awake clock. */
  clock: number;
  multiplier: number;
}

/** Awake clock and multiplier at `ts`. Undefined while asleep or with no sleep logged in the 48h before. */
export function getWakeStateAt(index: WakeIndex, ts: number): WakeState | undefined {
  const i = lastAnchorBefore(index.anchors, ts);
  const next = index.anchors[i + 1];
  if (next && next.start <= ts) return getGapState(index, next, ts);
  if (i < 0) return undefined;
  const anchor = index.anchors[i];
  if (ts - anchor.end > MAX_AWAKE_GAP_HOURS * MS_PER_HOUR) return undefined;
  const clock = anchor.clock + (ts - anchor.end) / MS_PER_HOUR;
  return { anchor, clock, multiplier: getWakeMultiplierAt(clock, index.settings.plateauHours) };
}

/** Up in the middle of a night, before going back to sleep: the bonus of having woken then. */
function getGapState(index: WakeIndex, night: WakeAnchor, ts: number): WakeState | undefined {
  const gap = night.gaps?.find(
    item => ts >= item.start && ts < item.end && item.start - night.start >= NAP_MAX_HOURS * MS_PER_HOUR,
  );
  if (!gap) return undefined;
  const short = Math.max(0, index.settings.targetSleepHours - gap.asleepBefore);
  const anchor: WakeAnchor = {
    kind: 'sleep',
    start: night.start,
    end: gap.start,
    asleepHours: gap.asleepBefore,
    clock: short,
    adjustHours: short,
  };
  const clock = short + (ts - gap.start) / MS_PER_HOUR;
  return { anchor, clock, multiplier: getWakeMultiplierAt(clock, index.settings.plateauHours) };
}

/** Multiplier at `ts`, 1 when unknown. */
function multiplierAt(index: WakeIndex, ts: number): number {
  return getWakeStateAt(index, ts)?.multiplier ?? 1;
}

type BonusBehavior = Partial<Pick<BehaviorEntry, 'id' | 'type' | 'wakeBonusOff'>>;

export function canGetWakeBonus(behavior: BonusBehavior | undefined, index: WakeIndex | undefined): boolean {
  if (!index?.settings.enabled || !behavior?.id) return false;
  if (behavior.wakeBonusOff || behavior.type === 'undesirable') return false;
  return !index.sleepBehaviorIds.has(behavior.id);
}

/** Bonus multiplier of one log: at its time, or averaged over a timed session. Undefined = no bonus (×1). */
export function getLogWakeMultiplierFor(
  log: Pick<LogEntry, 'timestamp' | 'endTimestamp'>,
  behavior: BonusBehavior | undefined,
  index: WakeIndex | undefined,
): number | undefined {
  if (!index || !canGetWakeBonus(behavior, index)) return undefined;
  const start = getLogStartTimestamp(log as LogEntry);
  const end = getLogEndTimestamp(log as LogEntry);
  if (!(end > start)) return getWakeStateAt(index, start)?.multiplier;
  const steps = Math.max(1, Math.ceil((end - start) / SAMPLE_MS));
  let total = 0;
  let known = false;
  for (let i = 0; i < steps; i++) {
    const ts = start + ((i + 0.5) * (end - start)) / steps;
    const state = getWakeStateAt(index, ts);
    if (state) known = true;
    total += state?.multiplier ?? 1;
  }
  if (!known) return undefined;
  return Math.max(WAKE_FLOOR_MULTIPLIER, Number(roundStep(total / steps).toFixed(2)));
}

// ---- The current index, kept in step with the stores (see wake-bonus-store.ts) ----

let currentIndex: WakeIndex | undefined;
let currentVersion = 0;
const logMultiplierCache = new WeakMap<object, { version: number; behaviorId?: string; value: number | undefined }>();

let currentKey = '';

/** A string that only changes when the bonus of some log could change. */
function wakeIndexKey(index: WakeIndex | undefined): string {
  if (!index) return '';
  const { enabled, plateauHours, targetSleepHours } = index.settings;
  const anchors = index.anchors
    .map(
      a =>
        `${a.kind}${a.start}-${a.end}:${a.clock.toFixed(4)}${a.gaps?.map(g => `/${g.start}-${g.end}`).join('') ?? ''}`,
    )
    .join(',');
  const sleepIds = [...index.sleepBehaviorIds].sort().join(',');
  return `${index.dayCutoffHour}|${enabled}|${plateauHours}|${targetSleepHours}|${sleepIds}|${anchors}`;
}

/** Sets the current index. Saving an ordinary log rebuilds it unchanged, which keeps every XP cache valid. */
export function setWakeIndex(index: WakeIndex | undefined): void {
  const key = wakeIndexKey(index);
  if (key === currentKey && currentIndex) return;
  currentKey = key;
  currentIndex = index;
  currentVersion += 1;
}

export function getWakeIndex(): WakeIndex | undefined {
  return currentIndex;
}

/** Changes whenever the index does, so XP caches can tell their totals went stale. */
export function getWakeIndexVersion(): number {
  return currentVersion;
}

/** Bonus multiplier of a saved log from the current index. Undefined = ×1 (no chip). */
export function getLogWakeMultiplier(
  log: Pick<LogEntry, 'timestamp' | 'endTimestamp'>,
  behavior?: BonusBehavior,
): number | undefined {
  if (!currentIndex) return undefined;
  const cached = logMultiplierCache.get(log);
  if (cached && cached.version === currentVersion && cached.behaviorId === behavior?.id) return cached.value;
  const value = getLogWakeMultiplierFor(log, behavior, currentIndex);
  logMultiplierCache.set(log, { version: currentVersion, behaviorId: behavior?.id, value });
  return value;
}

// ---- Display ----

export type WakeTone = 'good' | 'neutral' | 'low' | 'bad';

/** Green at ×1.25 or more, grey near ×1, amber under ×0.8, red under ×0.4. */
export function getWakeTone(multiplier: number): WakeTone {
  if (multiplier >= 1.25) return 'good';
  if (multiplier >= 0.8) return 'neutral';
  if (multiplier >= 0.4) return 'low';
  return 'bad';
}

export const WAKE_TONE_COLORS: Record<WakeTone, { bg: string; fg: string }> = {
  good: { bg: '#1d3524', fg: '#4ade80' },
  neutral: { bg: '#2a2a2a', fg: '#cccccc' },
  low: { bg: '#3a2f12', fg: '#fbbf24' },
  bad: { bg: '#3a1a1a', fg: '#f87171' },
};

export function formatWakeMultiplier(multiplier: number): string {
  return `×${multiplier.toFixed(2)}`;
}

/** "+20 Bonus XP" above ×1, "−10 XP" below it. */
export function formatBonusXp(bonus: number): string {
  const rounded = Math.round(bonus);
  return rounded >= 0 ? `+${rounded} Bonus XP` : `−${-rounded} XP`;
}

/** XP a log of `baseXp` gains (or loses) from the bonus. */
export function getBonusXp(baseXp: number, multiplier: number | undefined): number {
  return multiplier == null ? 0 : Number((baseXp * multiplier - baseXp).toFixed(1));
}

/** Points of the multiplier curve for a small chart: hours 0..`hours` at 15-minute steps. */
export function getWakeCurvePoints(plateauHours: number, hours = 26): { h: number; m: number }[] {
  const points: { h: number; m: number }[] = [];
  for (let h = 0; h <= hours; h += 0.25) points.push({ h, m: getWakeMultiplierAt(h, plateauHours) });
  return points;
}

/** Hours on the awake clock until the multiplier drops below `below`. 0 when it already is. */
export function getHoursUntilBelow(awakeHours: number, plateauHours: number, below = 1): number | undefined {
  if (getWakeMultiplierAt(awakeHours, plateauHours) < below) return 0;
  for (let h = Math.max(0, awakeHours); h <= WAKE_FLOOR_HOURS + 1; h += 1 / 60) {
    if (getWakeMultiplierAt(h, plateauHours) < below) return h - awakeHours;
  }
  return undefined;
}
