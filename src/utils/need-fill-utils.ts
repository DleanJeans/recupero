import type { BehaviorEntry } from '../types/behavior';
import type { NeedId } from '../types/need';

/** A need must rise by at least this many points to get an overlay (ignores rounding noise). */
export const NEED_FILL_MIN_RISE = 2;
/** A fill is shown only if the screen gets back to Routines within this long, so old syncs don't pop up. */
export const NEED_FILL_MAX_AGE_MS = 15_000;
/** Cap on rows in the overlay; the biggest rises win. */
export const NEED_FILL_MAX_ROWS = 4;

/** Where a fill came from: the behaviour (or app) logged, and for how long when it was timed. */
export interface NeedFillSource {
  behavior: BehaviorEntry;
  durationMs?: number;
}

export interface NeedFill {
  needId: NeedId;
  from: number;
  to: number;
  source?: NeedFillSource;
}

/** Distance below the safe area: just under the Behaviors/Timeline tabs, so they and the filters stay tappable. */
export const NEED_FILL_TOP_OFFSET = 56;
/** A timed log shows its duration only from this long. */
const MIN_SHOWN_DURATION_MS = 60_000;

/** The behaviour that filled a need at `refillAt` and the length of that log, if it had one. */
export function getNeedFillSource(
  behavior: BehaviorEntry | undefined,
  refillAt: number | undefined,
): NeedFillSource | undefined {
  if (!behavior) return undefined;
  const log =
    behavior.logs.find(item => item.timestamp === refillAt || item.endTimestamp === refillAt) ??
    behavior.logs.reduce<BehaviorEntry['logs'][number] | undefined>(
      (latest, item) => (!latest || item.timestamp > latest.timestamp ? item : latest),
      undefined,
    );
  const durationMs = log?.endTimestamp != null ? log.endTimestamp - log.timestamp : undefined;
  return { behavior, durationMs: durationMs != null && durationMs >= MIN_SHOWN_DURATION_MS ? durationMs : undefined };
}

/**
 * Needs whose level rose since `previous`, plus needs a new behaviour side effect lowered (a side effect
 * landed since `previousEffectAt`). Needs being filled by a running timer are skipped, since they creep up
 * all the time. Biggest change first.
 */
export function getNeedFills(
  previous: ReadonlyMap<NeedId, number>,
  current: ReadonlyArray<{
    id: NeedId;
    level?: number;
    timerFullInMs?: number;
    lastEffectAt?: number;
    lastRefillAt?: number;
    lastRefillBehaviorId?: string;
  }>,
  previousEffectAt?: ReadonlyMap<NeedId, number | undefined>,
  behaviors: ReadonlyArray<BehaviorEntry> = [],
): NeedFill[] {
  const fills: NeedFill[] = [];
  for (const need of current) {
    if (need.level == null || need.timerFullInMs != null) continue;
    const from = previous.get(need.id) ?? 0;
    if (need.level - from >= NEED_FILL_MIN_RISE) {
      const behavior = behaviors.find(item => item.id === need.lastRefillBehaviorId);
      fills.push({ needId: need.id, from, to: need.level, source: getNeedFillSource(behavior, need.lastRefillAt) });
    }
    const newEffect =
      previousEffectAt != null && need.lastEffectAt != null && need.lastEffectAt !== previousEffectAt.get(need.id);
    if (newEffect && from - need.level >= NEED_FILL_MIN_RISE) fills.push({ needId: need.id, from, to: need.level });
  }
  const change = (fill: NeedFill) => Math.abs(fill.to - fill.from);
  return fills.sort((a, b) => change(b) - change(a)).slice(0, NEED_FILL_MAX_ROWS);
}

/** Merges new fills into waiting ones: same need keeps the earliest `from` and the latest `to`. */
export function mergeNeedFills(waiting: NeedFill[], added: NeedFill[]): NeedFill[] {
  const byNeed = new Map(waiting.map(fill => [fill.needId, fill]));
  for (const fill of added) {
    const existing = byNeed.get(fill.needId);
    byNeed.set(fill.needId, existing ? { ...fill, from: existing.from } : fill);
  }
  return [...byNeed.values()]
    .filter(fill => Math.abs(fill.to - fill.from) >= NEED_FILL_MIN_RISE)
    .slice(0, NEED_FILL_MAX_ROWS);
}

/** Widest the fill card grows on wide or landscape windows, so it stays a compact toast instead of a full-width bar. */
export const NEED_FILL_WIDE_MAX_WIDTH = 420;

/** Sample fills for the Settings preview: the first needs rising, the first one tagged with a behaviour. */
export function buildNeedFillPreview(needIds: readonly NeedId[], behavior?: BehaviorEntry): NeedFill[] {
  const rises: Array<[number, number]> = [
    [24, 82],
    [40, 74],
    [60, 100],
  ];
  return needIds.slice(0, rises.length).map((needId, index) => ({
    needId,
    from: rises[index][0],
    to: rises[index][1],
    source: behavior && index < 2 ? { behavior, durationMs: index === 0 ? 45 * 60_000 : undefined } : undefined,
  }));
}
