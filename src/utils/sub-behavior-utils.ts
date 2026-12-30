import type { BehaviorEntry, LogEntry, SubBehavior } from '../types/behavior';
import { iconText } from './icon-utils';

/** Colours given to subs by position when they have none of their own (green, purple, sky, amber, pink, teal). */
export const SUB_COLORS = ['#4ADE80', '#C084FC', '#38BDF8', '#FBBF24', '#F472B6', '#2DD4BF'];
/** Subs with XP off (e.g. "Others") read as neutral grey. */
export const SUB_NO_XP_COLOR = '#A3A3A3';

/** A split mark from the overlay: from `timestamp` on, `packageName`'s time goes to `subId`. */
export interface SubMark {
  timestamp: number;
  packageName: string;
  subId: string;
  /** Switched by the project on screen, not by a tap: which sub it means follows the project's match (REC-102). */
  auto?: boolean;
}

export function getSubBehaviors(behavior: Pick<BehaviorEntry, 'subBehaviors'> | undefined): SubBehavior[] {
  return behavior?.subBehaviors ?? [];
}

export function hasSubBehaviors(behavior: Pick<BehaviorEntry, 'subBehaviors'> | undefined): boolean {
  return (behavior?.subBehaviors?.length ?? 0) > 0;
}

export function getSubColor(behavior: Pick<BehaviorEntry, 'subBehaviors'>, subId: string): string {
  const subs = getSubBehaviors(behavior);
  const index = subs.findIndex(sub => sub.id === subId);
  const sub = subs[index];
  if (!sub) return SUB_NO_XP_COLOR;
  if (sub.color) return sub.color;
  if (!sub.xp) return SUB_NO_XP_COLOR;
  // Count only subs with XP so "Others" (no XP) doesn't use up a colour.
  const xpIndex = subs.slice(0, index).filter(s => s.xp && !s.color).length;
  return SUB_COLORS[xpIndex % SUB_COLORS.length];
}

export function findSub(behavior: Pick<BehaviorEntry, 'subBehaviors'> | undefined, subId: string | undefined) {
  return subId ? behavior?.subBehaviors?.find(sub => sub.id === subId) : undefined;
}

const subLogsCache = new WeakMap<LogEntry[], Map<string, LogEntry[]>>();

/** The behaviour's logs tagged with one sub. Cached per logs array so XP caches keyed by the array keep working. */
export function getSubLogs(logs: LogEntry[], subId: string): LogEntry[] {
  let bySub = subLogsCache.get(logs);
  if (!bySub) {
    bySub = new Map();
    subLogsCache.set(logs, bySub);
  }
  const cached = bySub.get(subId);
  if (cached) return cached;
  const filtered = logs.filter(log => log.subId === subId);
  bySub.set(subId, filtered);
  return filtered;
}

/**
 * The behaviour as seen by one sub: only that sub's logs, the behaviour's XP settings (XP off for a time-only sub).
 * Feed it to the usual XP, rank and decay helpers to get the sub's numbers.
 */
export function getSubView(behavior: BehaviorEntry, subId: string): BehaviorEntry {
  const sub = findSub(behavior, subId);
  return {
    ...behavior,
    logs: getSubLogs(behavior.logs, subId),
    xpEnabled: sub?.xp && behavior.xpEnabled ? true : undefined,
  };
}

/** Splits a timed log into two at `at`: the first keeps the id, the second gets `newId`. Undefined if `at` is not inside. */
export function splitLogAt(log: LogEntry, at: number, newId: string): [LogEntry, LogEntry] | undefined {
  const end = log.endTimestamp;
  if (end == null || at <= log.timestamp || at >= end) return undefined;
  return [
    { ...log, endTimestamp: at },
    { ...log, id: newId, timestamp: at, endTimestamp: end },
  ];
}

/** The built-in overlay chip for time that belongs to none of the behavior's sub-behaviors; it leaves the log untagged. */
export const OTHER_SUB_ID = '__other';
const OTHER_NAMES = new Set(['other', 'others', 'misc']);

/** The sub that time outside every other sub goes to: the behaviour's own "Other" when it has one, else the built-in. */
export function getOtherSubId(behavior: Pick<BehaviorEntry, 'subBehaviors'>): string {
  return getSubBehaviors(behavior).find(sub => OTHER_NAMES.has(sub.name.trim().toLowerCase()))?.id ?? OTHER_SUB_ID;
}

/** The sub active at `time` for one app's sorted marks (latest mark at or before it), or undefined. */
function subAt(marks: SubMark[], time: number): string | undefined {
  let found: string | undefined;
  for (const mark of marks) {
    if (mark.timestamp > time) break;
    found = mark.subId;
  }
  return found;
}

/**
 * Tags an app's automatic logs with the sub picked on the overlay, cutting a log where the sub was switched.
 * Only untouched auto logs (source "app-usage", never edited by hand) ending after `fromTs` are changed, and a
 * log's tag is only set when a mark covers it, so older logs keep their tags. Running it again changes nothing.
 */
export function applySubMarksToLogs(
  logs: LogEntry[],
  marks: SubMark[],
  subIds: ReadonlySet<string>,
  fromTs: number,
  createId: () => string,
): { logs: LogEntry[]; changed: boolean } {
  const sorted = marks.filter(mark => subIds.has(mark.subId)).sort((a, b) => a.timestamp - b.timestamp);
  if (sorted.length === 0) return { logs, changed: false };
  let changed = false;
  const result: LogEntry[] = [];
  for (const log of logs) {
    const end = log.endTimestamp;
    if (log.source !== 'app-usage' || log.editedAt != null || end == null || end <= fromTs) {
      result.push(log);
      continue;
    }
    // Cut at every switch inside the log, then tag each piece with the sub active at its start.
    const cuts = sorted.filter(mark => mark.timestamp > log.timestamp && mark.timestamp < end).map(m => m.timestamp);
    const bounds = [log.timestamp, ...cuts, end];
    const pieces: LogEntry[] = [];
    for (let i = 0; i < bounds.length - 1; i++) {
      const marked = subAt(sorted, bounds[i]);
      // "Other" clears the tag; no mark at all keeps whatever tag the log has.
      const subId = marked === OTHER_SUB_ID ? undefined : (marked ?? log.subId);
      const prev = pieces[pieces.length - 1];
      if (prev && prev.subId === subId) {
        prev.endTimestamp = bounds[i + 1];
        continue;
      }
      pieces.push({
        ...log,
        id: i === 0 ? log.id : createId(),
        timestamp: bounds[i],
        endTimestamp: bounds[i + 1],
        subId,
      });
    }
    if (pieces.length !== 1 || pieces[0].subId !== log.subId) changed = true;
    result.push(...pieces);
  }
  return changed ? { logs: result, changed } : { logs, changed };
}

/** What the native overlay needs to draw one sub chip and its level ring. */
export interface OverlaySub {
  id: string;
  emoji: string;
  label: string;
  color: string;
  /** Local file path of the sub's image icon, when it has one (the emoji is then "•"). */
  image?: string;
  ring?: { text: string; inLevel: number; forLevel: number };
}

export function buildOverlaySubs(
  behavior: BehaviorEntry,
  levelOf: (view: BehaviorEntry) => { text: string; inLevel: number; forLevel: number } | undefined,
  imageOf?: (icon: string) => string | undefined,
): OverlaySub[] {
  const subs: OverlaySub[] = getSubBehaviors(behavior).map(sub => {
    const view = getSubView(behavior, sub.id);
    return {
      id: sub.id,
      emoji: (sub.icon ? iconText(sub.icon) : '') || '•',
      label: sub.name,
      color: getSubColor(behavior, sub.id),
      ...(sub.icon && imageOf && !iconText(sub.icon) ? { image: imageOf(sub.icon) } : {}),
      ...(view.xpEnabled ? { ring: levelOf(view) } : {}),
    };
  });
  // Built-in "Other" chip, unless the behavior already has a sub with a name like it.
  if (subs.length > 0 && !getSubBehaviors(behavior).some(sub => OTHER_NAMES.has(sub.name.trim().toLowerCase()))) {
    subs.push({ id: OTHER_SUB_ID, emoji: '📦', label: 'Other', color: '#9CA3AF' });
  }
  return subs;
}

/** The sub new time should default to: the one on the newest tagged log, else the first. */
export function getDefaultSubId(behavior: BehaviorEntry): string | undefined {
  const subs = getSubBehaviors(behavior);
  if (subs.length === 0) return undefined;
  let newest: LogEntry | undefined;
  for (const log of behavior.logs) {
    if (log.subId && subs.some(s => s.id === log.subId) && (!newest || log.timestamp > newest.timestamp)) newest = log;
  }
  return newest?.subId ?? subs[0].id;
}
