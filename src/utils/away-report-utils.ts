import type { BehaviorEntry } from '../types/behavior';
import type { NeedId } from '../types/need';
import { isCooldownActive } from './cooldown-utils';
import { cumulativeXpForLevel, getLevelProgress, getRankLevel, MAX_RANK_LEVEL, XP_DECAY_RULE } from './xp-utils';

/** Effective XP of each behavior and level of each need, saved when the app goes to the background. */
export interface AwaySnapshot {
  at: number;
  xp: Record<string, number>;
  needs: Record<NeedId, number>;
  /** Wake-up bonus rules the XP was worked out with; a snapshot from other rules can't be compared. */
  wakeKey?: string;
  /** XP_DECAY_RULE the XP was worked out with. Missing = before REC-70 (one log lost at a time). */
  decayRule?: number;
}

export interface AwayBehaviorItem {
  behaviorId: string;
  from: number;
  to: number;
}

export interface AwayNeedItem {
  needId: NeedId;
  from: number;
  to: number;
  cravingLine: number;
}

/** A behavior whose cooldown ended inside the report's window. */
export interface AwayCooledItem {
  behaviorId: string;
  /** When the cooldown ended. */
  endedAt: number;
  cooldownMinutes: number;
  limit: boolean;
}

export interface AwayReport {
  since: number;
  /** When the report was made (the end of the window). */
  until: number;
  needs: AwayNeedItem[];
  behaviors: AwayBehaviorItem[];
  /** Newest first. Missing on reports saved before this existed. */
  cooled?: AwayCooledItem[];
}

/** A need shows when it dropped at least this many points (of 100) since the last open. */
export const AWAY_NEED_MIN_DROP = 5;
/** XP changes smaller than this are float noise, not decay. */
const XP_EPSILON = 0.05;

export const DEFAULT_AWAY_POP_SECONDS = 0.5;
export const DEFAULT_AWAY_BAR_SECONDS = 0.8;
/** Gap between rows that scroll into view together. */
export const AWAY_SCROLL_STAGGER_SECONDS = 0.1;

interface CurrentNeed {
  id: NeedId;
  level?: number;
  cravingLine: number;
}

/** False when the snapshot's XP was worked out under other wake-up bonus rules (or before the bonus existed),
 *  so a lower XP now would be the rules changing, not decay. */
export function canCompareAwaySnapshot(snapshot: AwaySnapshot, wakeKey: string): boolean {
  return snapshot.wakeKey === wakeKey;
}

/** What decayed between the snapshot and now: needs that fell 5+ points, behaviors that lost XP. */
export function buildAwayReport(
  snapshot: AwaySnapshot,
  currentXp: Record<string, number>,
  currentNeeds: CurrentNeed[],
  until: number,
  cooled: AwayCooledItem[] = [],
): AwayReport {
  const needs: AwayNeedItem[] = [];
  for (const need of currentNeeds) {
    const from = snapshot.needs[need.id];
    if (from == null || need.level == null) continue;
    if (from - need.level >= AWAY_NEED_MIN_DROP) {
      needs.push({ needId: need.id, from, to: need.level, cravingLine: need.cravingLine });
    }
  }
  needs.sort((a, b) => b.from - b.to - (a.from - a.to));

  const behaviors: AwayBehaviorItem[] = [];
  // XP saved under older decay rules is not comparable: the loss would come from the update, not from being away.
  const sameRule = snapshot.decayRule === XP_DECAY_RULE;
  for (const [behaviorId, to] of sameRule ? Object.entries(currentXp) : []) {
    const from = snapshot.xp[behaviorId];
    if (from == null) continue;
    if (from - to > XP_EPSILON) behaviors.push({ behaviorId, from, to });
  }
  behaviors.sort((a, b) => {
    const dropA = getRankLevel(a.from) > getRankLevel(a.to) ? 1 : 0;
    const dropB = getRankLevel(b.from) > getRankLevel(b.to) ? 1 : 0;
    return dropB - dropA || b.from - b.to - (a.from - a.to);
  });

  return { since: snapshot.at, until, needs, behaviors, cooled };
}

/** Behaviors whose cooldown ended after `since` and by `until`, newest first. */
export function getCooledDownItems(
  behaviors: BehaviorEntry[],
  since: number,
  until: number,
  hidePrivate = false,
): AwayCooledItem[] {
  const items: AwayCooledItem[] = [];
  for (const behavior of behaviors) {
    if (behavior.archivedAt != null || behavior.lastTimestamp == null || !isCooldownActive(behavior)) continue;
    if (hidePrivate && behavior.private) continue;
    const { cooldownMinutes } = behavior;
    const endedAt = behavior.lastTimestamp + cooldownMinutes * 60_000;
    if (endedAt <= since || endedAt > until) continue;
    items.push({ behaviorId: behavior.id, endedAt, cooldownMinutes, limit: behavior.cooldownType === 'limit' });
  }
  return items.sort((a, b) => b.endedAt - a.endedAt);
}

export function isAwayReportEmpty(report: AwayReport): boolean {
  return report.needs.length === 0 && report.behaviors.length === 0 && !report.cooled?.length;
}

export function getAwayRankDropCount(report: AwayReport): number {
  return report.behaviors.filter(item => getRankLevel(item.from) > getRankLevel(item.to)).length;
}

export function getAwayNewCravingCount(report: AwayReport): number {
  return report.needs.filter(item => item.from >= item.cravingLine && item.to < item.cravingLine).length;
}

export function getAwayTotalXpLost(report: AwayReport): number {
  return Math.round(report.behaviors.reduce((total, item) => total + item.from - item.to, 0));
}

// ---- Animation timeline (seconds since the row started) ----

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** 0..1 through a step of `duration`; a 0 s step is done as soon as it starts. */
const fraction = (t: number, duration: number) => (duration <= 0 ? (t >= 0 ? 1 : 0) : clamp01(t / duration));
const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
/** Overshoots a little past 1 before settling, like a pop. */
const easeOutBack = (x: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2;
};

/** Scale of something popping in: 0.5 -> ~1.06 -> 1. */
export function popScale(t: number, popSeconds: number): number {
  return 0.5 + 0.5 * easeOutBack(fraction(t, popSeconds));
}

function popOpacity(t: number, popSeconds: number): number {
  return t < 0 ? 0 : clamp01(fraction(t, popSeconds) * 2);
}

/** The bar starts draining a little before the row's pop ends. */
export function drainDelay(popSeconds: number): number {
  return popSeconds * 0.7;
}

type DrainStep = { kind: 'drain'; from: number; to: number; duration: number } | { kind: 'pop'; level: number };

/** Bar steps for a behavior: drain to each rank boundary, pop the lower rank's pill, then drain to the new XP. */
function getBehaviorSteps(item: AwayBehaviorItem, barSeconds: number): DrainStep[] {
  const fromLevel = getRankLevel(item.from);
  const toLevel = getRankLevel(item.to);
  if (fromLevel === toLevel) return [{ kind: 'drain', from: item.from, to: item.to, duration: barSeconds }];
  const steps: DrainStep[] = [];
  let xp = item.from;
  for (let level = fromLevel; level > toLevel; level--) {
    const boundary = cumulativeXpForLevel(level);
    steps.push({ kind: 'drain', from: xp, to: boundary, duration: barSeconds * 0.55 });
    steps.push({ kind: 'pop', level: level - 1 });
    xp = boundary;
  }
  steps.push({ kind: 'drain', from: xp, to: item.to, duration: barSeconds * 0.75 });
  return steps;
}

export interface BehaviorRowFrame {
  opacity: number;
  scale: number;
  xp: number;
  level: number;
  /** 0..1 fill within `level`. */
  progress: number;
  /** 0..1 end of the faded "where you were" part, >= progress. */
  ghostEnd: number;
  pillScale: number;
  /** The rank has dropped by now. */
  dropped: boolean;
  done: boolean;
}

export function getBehaviorRowFrame(
  item: AwayBehaviorItem,
  t: number,
  popSeconds: number,
  barSeconds: number,
): BehaviorRowFrame {
  const fromLevel = getRankLevel(item.from);
  let xp = item.from;
  let level = fromLevel;
  let pillScale = 1;
  let done = false;
  let rest = t - drainDelay(popSeconds);
  if (rest >= 0) {
    done = true;
    for (const step of getBehaviorSteps(item, barSeconds)) {
      if (step.kind === 'drain') {
        const q = easeInOut(fraction(rest, step.duration));
        xp = step.from + (step.to - step.from) * q;
        if (rest < step.duration) {
          done = false;
          break;
        }
        rest -= step.duration;
      } else {
        level = step.level;
        pillScale = popScale(rest, popSeconds);
        if (rest < popSeconds) {
          done = false;
          break;
        }
        rest -= popSeconds;
        pillScale = 1;
      }
    }
  }
  if (done) {
    xp = item.to;
    level = getRankLevel(item.to);
  }
  // At a boundary the bar is empty before the pop and full after it.
  const levelStart = cumulativeXpForLevel(level);
  const levelSpan = cumulativeXpForLevel(level + 1) - levelStart;
  const progress = level >= MAX_RANK_LEVEL ? 1 : clamp01((xp - levelStart) / levelSpan);
  const ghostEnd = level === fromLevel ? Math.max(progress, getLevelProgress(item.from)) : 1;
  return {
    opacity: popOpacity(t, popSeconds),
    scale: t < 0 ? 0.5 : popScale(t, popSeconds),
    xp,
    level,
    progress,
    ghostEnd,
    pillScale,
    dropped: level < fromLevel,
    done: done && t >= popSeconds,
  };
}

export interface CooledRowFrame {
  opacity: number;
  scale: number;
  /** 0..1 fill of the cooldown bar. */
  progress: number;
}

/** A cooled-down row pops in, then its bar charges up to full. */
export function getCooledRowFrame(t: number, popSeconds: number, barSeconds: number): CooledRowFrame {
  return {
    opacity: popOpacity(t, popSeconds),
    scale: t < 0 ? 0.5 : popScale(t, popSeconds),
    progress: easeInOut(fraction(t - drainDelay(popSeconds), barSeconds)),
  };
}

export interface NeedRowFrame {
  opacity: number;
  scale: number;
  level: number;
  /** Scale of the % text: pops when the need crosses its craving line. */
  percentScale: number;
  done: boolean;
}

/** Time (0..1 of the drain) at which a need crosses its craving line, or null if it never does. */
function getCravingCrossing(item: AwayNeedItem): number | null {
  if (!(item.from >= item.cravingLine && item.to < item.cravingLine)) return null;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (item.from + (item.to - item.from) * easeInOut(mid) < item.cravingLine) hi = mid;
    else lo = mid;
  }
  return hi;
}

export function getNeedRowFrame(item: AwayNeedItem, t: number, popSeconds: number, barSeconds: number): NeedRowFrame {
  const rest = t - drainDelay(popSeconds);
  const q = rest < 0 ? 0 : easeInOut(fraction(rest, barSeconds));
  const level = item.from + (item.to - item.from) * q;
  let percentScale = 1;
  const crossing = getCravingCrossing(item);
  let popEnd = 0;
  if (crossing != null) {
    const sinceCross = rest - crossing * barSeconds;
    popEnd = crossing * barSeconds + popSeconds;
    if (sinceCross >= 0) percentScale = popScale(sinceCross, popSeconds);
  }
  return {
    opacity: popOpacity(t, popSeconds),
    scale: t < 0 ? 0.5 : popScale(t, popSeconds),
    level,
    percentScale,
    done: t >= popSeconds && rest >= Math.max(barSeconds, popEnd),
  };
}

export interface AwayRowLayout {
  key: string;
  y: number;
  height: number;
}

/** Rows that overlap the visible window [top, top + height). */
export function getVisibleRowKeys(rows: AwayRowLayout[], top: number, height: number): string[] {
  return rows.filter(row => row.y < top + height && row.y + row.height > top).map(row => row.key);
}

/** Rows with more than half still below the visible window: still to scroll into view. */
export function countRowsBelow(rows: AwayRowLayout[], top: number, height: number): number {
  return rows.filter(row => row.y + row.height / 2 >= top + height).length;
}

/** Start times for rows that have not started yet: one after another, `gap` seconds apart from `from`. */
export function scheduleRowStarts(
  starts: Record<string, number>,
  keys: string[],
  from: number,
  gap: number,
): { starts: Record<string, number>; next: number } {
  const next = { ...starts };
  let at = from;
  for (const key of keys) {
    if (next[key] != null) continue;
    next[key] = at;
    at += gap;
  }
  return { starts: next, next: at };
}

/** Sample report for the Settings preview, built from real behaviors and needs: a few rank drops and small losses. */
export function buildAwayPreviewReport(
  currentXp: Record<string, number>,
  currentNeeds: CurrentNeed[],
  now: number,
  cooled: AwayCooledItem[] = [],
): AwayReport {
  const ids = Object.entries(currentXp)
    .filter(([, xp]) => xp > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
  const behaviors = ids.map(([behaviorId, to], index) => {
    // The first three drop a rank: start just above the next level's line.
    const from = index < 3 ? cumulativeXpForLevel(getRankLevel(to) + 1) + 4 : to + 8 + index * 4;
    return { behaviorId, from, to };
  });
  const needs = currentNeeds
    .filter(need => need.level != null)
    .slice(0, 5)
    .map((need, index) => {
      const to = need.level ?? 0;
      return { needId: need.id, from: Math.min(100, to + 12 + index * 7), to, cravingLine: need.cravingLine };
    });
  const snapshot: AwaySnapshot = {
    at: now - 5 * 60 * 60 * 1000,
    xp: Object.fromEntries(behaviors.map(item => [item.behaviorId, item.from])),
    needs: Object.fromEntries(needs.map(item => [item.needId, item.from])),
    decayRule: XP_DECAY_RULE,
  };
  return buildAwayReport(
    snapshot,
    Object.fromEntries(behaviors.map(item => [item.behaviorId, item.to])),
    needs.map(item => ({ id: item.needId, level: item.to, cravingLine: item.cravingLine })),
    now,
    cooled,
  );
}

/** Seconds after its start when a row has finished animating (a safe upper bound). */
export function getAwayRowEnd(levelsDropped: number, popSeconds: number, barSeconds: number): number {
  const bar = levelsDropped > 0 ? barSeconds * (0.55 * levelsDropped + 0.75) : barSeconds;
  return drainDelay(popSeconds) + bar + popSeconds * (levelsDropped + 1) + 0.05;
}

export function getLevelsDropped(item: AwayBehaviorItem): number {
  return Math.max(0, getRankLevel(item.from) - getRankLevel(item.to));
}

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Since 11:40 PM · 5 h ago"; another day adds its weekday: "Since Fri 9:40 PM · 2 days ago". */
export function formatAwaySince(since: number, now: number, timeText: string): string {
  const sameDay = new Date(since).toDateString() === new Date(now).toDateString();
  const when = sameDay ? timeText : `${SHORT_DAYS[new Date(since).getDay()]} ${timeText}`;
  const minutes = Math.max(1, Math.round((now - since) / 60_000));
  const hours = Math.round(minutes / 60);
  const ago =
    minutes < 60 ? `${minutes} min ago` : hours < 48 ? `${hours} h ago` : `${Math.round(hours / 24)} days ago`;
  return `Since ${when} · ${ago}`;
}

/** "Off" for 0, else "0.5 s". */
export function formatAwayAnimationSeconds(seconds: number): string {
  return seconds <= 0 ? 'Off' : `${seconds.toFixed(1)} s`;
}

/** Slider steps of 0.1 s land on float noise (0.30000000000000004); keep one decimal. */
export function roundAwayAnimationSeconds(seconds: number): number {
  return Math.round(Math.max(0, Math.min(1, seconds)) * 10) / 10;
}

/** Screen tabs: since the last open, or a fixed window back from now. */
export type AwayPeriod = 'last' | '1h' | '6h' | '12h' | '1d' | '3d' | '7d' | '1mo';

const HOUR_MS = 60 * 60 * 1000;
export const AWAY_PERIOD_MS: Record<Exclude<AwayPeriod, 'last'>, number> = {
  '1h': HOUR_MS,
  '6h': 6 * HOUR_MS,
  '12h': 12 * HOUR_MS,
  '1d': 24 * HOUR_MS,
  '3d': 3 * 24 * HOUR_MS,
  '7d': 7 * 24 * HOUR_MS,
  '1mo': 30 * 24 * HOUR_MS,
};
export const AWAY_WINDOW_PERIODS = Object.keys(AWAY_PERIOD_MS) as Exclude<AwayPeriod, 'last'>[];

/** Compact length for a tab label: "13m", "5h", "2d". */
export function formatAwayShortDuration(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}

/** Behaviors and tidiness marks as they were at `at`: later logs, check-ins and marks left out. */
export function filterLogsUpTo<T extends { logs: { timestamp: number }[] }>(behaviors: T[], at: number): T[] {
  return behaviors.map(behavior =>
    behavior.logs.every(log => log.timestamp <= at)
      ? behavior
      : { ...behavior, logs: behavior.logs.filter(log => log.timestamp <= at) },
  );
}
