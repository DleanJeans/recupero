import type { BehaviorEntry, BehaviorType } from '../types/behavior';
import { cumulativeXpForLevel, getEffectiveXp, getRankLevel, MAX_RANK_LEVEL, xpRequiredForLevel } from './xp-utils';

/** A behavior that reached a higher level, waiting for (or showing in) the level-up dialog. */
export interface LevelUpEvent {
  behaviorId: string;
  /** Effective XP just before the log(s) that leveled it up. */
  fromXp: number;
  /** Effective XP right after. */
  toXp: number;
  /** When it was noticed. */
  at: number;
  /** Noticed on opening the app (logs added while it was closed). */
  whileAway?: boolean;
}

/** Last seen level and effective XP of a behavior. */
export interface LevelSeen {
  level: number;
  xp: number;
}

const RANK_UP_BUTTON_TEXT: Record<BehaviorType, string> = {
  undesirable: 'Oh no!',
  neutral: 'Okay',
  desirable: 'Nice!',
};

/** The rank-up dialog's main button: counts what is still waiting, else reacts to the kind of behavior. */
export function getRankUpButtonText(type: BehaviorType, remaining: number): string {
  return remaining > 0 ? `Next (${remaining})` : RANK_UP_BUTTON_TEXT[type];
}

/** Behaviors whose level-up shows the dialog: XP on, not archived. */
export function canCelebrateLevelUp(behavior: BehaviorEntry, hidePrivate = false): boolean {
  if (!behavior.xpEnabled || behavior.archivedAt != null) return false;
  return !(hidePrivate && behavior.private);
}

/** Behaviors whose level-up also sends a notification: a habit to break only gets the dialog. */
export function canNotifyRankUp(behavior: BehaviorEntry): boolean {
  return canCelebrateLevelUp(behavior) && behavior.type !== 'undesirable' && !behavior.rankUpNotifyOff;
}

interface DetectOptions {
  now: number;
  dayCutoffHour: number;
  hidePrivate?: boolean;
  /** Behaviors before this change, to start the bar from the XP just before the new logs. */
  previous?: BehaviorEntry[];
  /** App open: a level lost to decay is lowered, so regaining it later celebrates again. */
  rebase?: boolean;
  /** The wake-up bonus moved since the last check: a level reached with no new log isn't celebrated. */
  bonusMoved?: boolean;
}

/** Compare each behavior's level with the last seen one. New behaviors are only recorded. */
export function detectLevelUps(
  behaviors: BehaviorEntry[],
  seen: Record<string, LevelSeen>,
  { now, dayCutoffHour, hidePrivate = false, previous, rebase = false, bonusMoved = false }: DetectOptions,
): { events: LevelUpEvent[]; seen: Record<string, LevelSeen>; changed: boolean } {
  const previousById = new Map(previous?.map(b => [b.id, b]));
  const next: Record<string, LevelSeen> = {};
  const events: LevelUpEvent[] = [];
  let changed = false;
  for (const behavior of behaviors) {
    if (!canCelebrateLevelUp(behavior, hidePrivate)) continue;
    const xp = getEffectiveXp(behavior, now, dayCutoffHour);
    const level = getRankLevel(xp);
    const last = seen[behavior.id];
    if (!last) {
      next[behavior.id] = { level, xp };
      changed = true;
      continue;
    }
    if (level > last.level) {
      const before = previousById.get(behavior.id);
      // Sleep added late lifts the XP of logs made after it: nothing new was done.
      if (bonusMoved && before && before.logs === behavior.logs) {
        next[behavior.id] = { level, xp };
        changed = true;
        continue;
      }
      const beforeXp = before && before !== behavior ? getEffectiveXp(before, now, dayCutoffHour) : last.xp;
      events.push({
        behaviorId: behavior.id,
        fromXp: Math.max(0, Math.min(beforeXp, xp)),
        toXp: xp,
        at: now,
        whileAway: rebase || undefined,
      });
      next[behavior.id] = { level, xp };
      changed = true;
      continue;
    }
    // Within a session the best level is kept, so editing a log down and up again does not celebrate twice.
    const keptLevel = rebase ? level : last.level;
    next[behavior.id] = { level: keptLevel, xp };
    if (keptLevel !== last.level || xp !== last.xp) changed = true;
  }
  if (Object.keys(seen).length !== Object.keys(next).length) changed = true;
  return { events, seen: next, changed };
}

/**
 * The saved levels with the ones other devices synced (`synced`, highest level seen per behavior) folded in, so a
 * rank up already shown on the phone isn't shown again on the web (and the other way round). The higher level wins.
 */
export function withSyncedLevels(
  seen: Record<string, LevelSeen>,
  synced: Record<string, number> | undefined,
): Record<string, LevelSeen> {
  if (!synced) return seen;
  let out = seen;
  for (const [id, level] of Object.entries(synced)) {
    if (typeof level !== 'number') continue;
    const last = seen[id];
    if (last && last.level >= level) continue;
    if (out === seen) out = { ...seen };
    out[id] = { level, xp: Math.max(last?.xp ?? 0, cumulativeXpForLevel(level)) };
  }
  return out;
}

/** The levels to sync from the saved ones: just each behavior's level (XP changes too often to send). */
export function syncedLevelsOf(seen: Record<string, LevelSeen>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, { level }] of Object.entries(seen)) out[id] = level;
  return out;
}

/** True when two synced level maps hold the same levels. */
export function sameSyncedLevels(a: Record<string, number> | undefined, b: Record<string, number>): boolean {
  const aKeys = Object.keys(a ?? {});
  return aKeys.length === Object.keys(b).length && aKeys.every(id => a?.[id] === b[id]);
}

/** What syncs: each behavior's level, and when it last went up or down. Older app versions send no times. */
export interface SyncedLevels {
  levels?: Record<string, unknown>;
  levelTimes?: Record<string, unknown>;
}

/** `times` with `now` for every behavior whose level moved from `before` to `after`. */
export function stampLevelTimes(
  before: Record<string, number>,
  after: Record<string, number>,
  times: Record<string, number>,
  now: number,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, level] of Object.entries(after)) {
    const time = id in before && before[id] !== level ? now : times[id];
    if (time !== undefined) out[id] = time;
  }
  return out;
}

/**
 * Two devices' synced levels after a clash: every behavior from both. The level that changed last wins, so a rank
 * lost to decay isn't put back by the other device; with no newer one, the higher level.
 */
export function mergeSyncedLevels(
  local: SyncedLevels,
  remote: SyncedLevels,
): { levels: Record<string, number>; levelTimes: Record<string, number> } {
  const levels: Record<string, number> = {};
  const levelTimes: Record<string, number> = {};
  for (const side of [local, remote])
    for (const [id, level] of Object.entries(side.levels ?? {})) {
      if (typeof level !== 'number') continue;
      const stamp = side.levelTimes?.[id];
      const time = typeof stamp === 'number' ? stamp : 0;
      const held = levelTimes[id] ?? 0;
      if (id in levels && (time < held || (time === held && level <= levels[id]))) continue;
      levels[id] = level;
      if (time > 0) levelTimes[id] = time;
    }
  return { levels, levelTimes };
}

/** The saved levels with the ones another device lowered after this one last changed them taken down too. */
export function withLoweredLevels(
  seen: Record<string, LevelSeen>,
  before: SyncedLevels,
  after: SyncedLevels,
): Record<string, LevelSeen> {
  let out = seen;
  for (const [id, level] of Object.entries(after.levels ?? {})) {
    const last = seen[id];
    if (typeof level !== 'number' || !last || level >= last.level) continue;
    if (Number(after.levelTimes?.[id] ?? 0) <= Number(before.levelTimes?.[id] ?? 0)) continue;
    if (out === seen) out = { ...seen };
    out[id] = { level, xp: Math.min(last.xp, cumulativeXpForLevel(level)) };
  }
  return out;
}

/** Add events to the queue. A behavior already waiting (and not on screen) grows to the new XP instead. */
export function mergeLevelUpEvents(
  queue: LevelUpEvent[],
  events: LevelUpEvent[],
  showingFirst: boolean,
): LevelUpEvent[] {
  const out = [...queue];
  for (const event of events) {
    const index = out.findIndex((item, i) => item.behaviorId === event.behaviorId && !(showingFirst && i === 0));
    if (index >= 0) out[index] = { ...out[index], toXp: event.toXp, at: event.at };
    else out.push(event);
  }
  return out;
}

/** Sample bar for the Settings preview: from 60% through the level below up to `xp` (or just past Lv1). */
export function getLevelUpPreviewRange(xp: number): { fromXp: number; toXp: number } {
  const level = getRankLevel(xp);
  if (level === 0) return { fromXp: 0, toXp: cumulativeXpForLevel(1) + 8 };
  const start = cumulativeXpForLevel(level - 1);
  return { fromXp: Math.round(start + 0.6 * xpRequiredForLevel(level - 1)), toXp: xp };
}

// --- Animation ---------------------------------------------------------------

/** Wait before the bar starts, so the dialog has faded in. */
export const LEVEL_UP_START_DELAY = 0.45;
/** Time to fill one level's part of the bar. */
export const LEVEL_UP_SEGMENT_SECONDS = 0.9;
/** Hold after reaching a level, while the rank pill pops. */
export const LEVEL_UP_POP_SECONDS = 0.4;

interface Segment {
  level: number;
  from: number;
  to: number;
  /** The bar fills to the next level at the end of this segment. */
  crosses: boolean;
}

function buildSegments(fromXp: number, toXp: number): Segment[] {
  const segments: Segment[] = [];
  let level = getRankLevel(fromXp);
  let xp = fromXp;
  const endLevel = getRankLevel(toXp);
  while (level < endLevel) {
    const next = cumulativeXpForLevel(level + 1);
    segments.push({ level, from: xp, to: next, crosses: true });
    xp = next;
    level++;
  }
  if (level < MAX_RANK_LEVEL && (toXp > xp || segments.length === 0))
    segments.push({ level, from: xp, to: toXp, crosses: false });
  return segments;
}

function segmentSeconds(segment: Segment): number {
  // Short top-ups still take a moment; a full level takes the full time.
  const share = (segment.to - segment.from) / xpRequiredForLevel(segment.level);
  return LEVEL_UP_SEGMENT_SECONDS * Math.max(0.35, Math.min(1, share));
}

function easeInOut(x: number): number {
  return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;
}

/** Biggest size of the new rank pill while it pops in, as a multiple of its normal size. */
export const RANK_POP_PEAK = 1.5;
/** Share of the first bar fill after which the pill reaches its peak. */
const RANK_POP_PEAK_AT = 0.6;

/**
 * Scale of the new rank pill at `t` seconds: 0 when the bar starts to fill, `RANK_POP_PEAK` partway, back to 1
 * exactly when the first fill ends (where the rank is reached). Stays 1 when no rank is crossed.
 */
export function getRankPopScale(fromXp: number, toXp: number, t: number): number {
  const first = buildSegments(fromXp, toXp)[0];
  if (!first?.crosses) return 1;
  const p = Math.min(1, Math.max(0, fillClock(buildSegments(fromXp, toXp), t) / segmentSeconds(first)));
  if (p >= 1) return 1;
  if (p < RANK_POP_PEAK_AT) {
    const x = p / RANK_POP_PEAK_AT;
    return RANK_POP_PEAK * (1 - (1 - x) ** 3);
  }
  return RANK_POP_PEAK - (RANK_POP_PEAK - 1) * easeInOut((p - RANK_POP_PEAK_AT) / (1 - RANK_POP_PEAK_AT));
}

export interface LevelUpFrame {
  xp: number;
  level: number;
  /** 0-1 progress within `level`. */
  progress: number;
  /** Rank pill scale (pops when a level is reached). */
  pillScale: number;
  /** Levels reached so far. */
  levelsGained: number;
}

/** Seconds the whole bar spends filling, across every level it passes. */
function totalFillSeconds(segments: Segment[]): number {
  return segments.reduce((sum, segment) => sum + segmentSeconds(segment), 0);
}

/**
 * Time spent filling the bar at `t`. One ease runs over the whole fill (not one per level), so the bar
 * does not slow down and speed up again where it wraps from 100% to 0%. Past the fill it keeps counting in real time.
 */
function fillClock(segments: Segment[], t: number): number {
  const clock = Math.max(0, t - LEVEL_UP_START_DELAY);
  const total = totalFillSeconds(segments);
  if (total <= 0) return clock;
  return clock < total ? easeInOut(clock / total) * total : clock;
}

/** Total length of the bar animation, in seconds. */
export function getLevelUpDuration(fromXp: number, toXp: number): number {
  const segments = buildSegments(fromXp, toXp);
  const crossings = segments.filter(segment => segment.crosses).length;
  // The last rank pill pop only needs room after the fill when it is not the first (that one lands with the fill).
  return LEVEL_UP_START_DELAY + totalFillSeconds(segments) + (crossings > 1 ? LEVEL_UP_POP_SECONDS : 0);
}

/** Bar, level and pill pop at `t` seconds after the dialog opened. */
export function getLevelUpFrame(fromXp: number, toXp: number, t: number): LevelUpFrame {
  const segments = buildSegments(fromXp, toXp);
  let clock = fillClock(segments, t);
  let levelsGained = 0;
  let pillScale = 1;
  for (const segment of segments) {
    const fill = segmentSeconds(segment);
    const required = xpRequiredForLevel(segment.level);
    const base = cumulativeXpForLevel(segment.level);
    if (clock < fill) {
      const xp = segment.from + (segment.to - segment.from) * (Math.max(0, clock) / fill);
      return { xp, level: segment.level, progress: (xp - base) / required, pillScale, levelsGained };
    }
    clock -= fill;
    pillScale = 1;
    if (!segment.crosses) continue;
    levelsGained++;
    // Ranks after the first bump the pill right as the bar wraps; the first one pops in along its fill instead.
    pillScale = clock < LEVEL_UP_POP_SECONDS ? 1 + 0.45 * Math.sin((Math.PI * clock) / LEVEL_UP_POP_SECONDS) : 1;
  }
  const level = getRankLevel(toXp);
  return {
    xp: toXp,
    level,
    progress: level >= MAX_RANK_LEVEL ? 1 : (toXp - cumulativeXpForLevel(level)) / xpRequiredForLevel(level),
    pillScale,
    levelsGained: level - getRankLevel(fromXp),
  };
}
