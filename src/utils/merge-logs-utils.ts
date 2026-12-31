import type { BehaviorEntry, Category, LogEntry, SubBehavior } from '../types/behavior';
import { findSub, getOtherSubId, getSubBehaviors } from './sub-behavior-utils';

export interface MovedLogs {
  logs: LogEntry[];
  /** Logs that lost at least one metadata value the target behaviour has no field for. */
  droppedCount: number;
}

/**
 * Logs of `source` re-keyed for `target`. Metadata is keyed by category field, so logs moving to another category
 * are matched by field name (case-insensitive); values with no matching field are dropped. Keys that are not
 * category fields (e.g. notes) always stay. Everything else on the log (cues, sleep, ids) is kept as is.
 */
export function prepareMovedLogs(
  logs: LogEntry[],
  sourceCategory: Category | undefined,
  targetCategory: Category | undefined,
): MovedLogs {
  if (!sourceCategory || !targetCategory || sourceCategory.id === targetCategory.id) {
    return { logs, droppedCount: 0 };
  }
  const sourceFields = sourceCategory.metadataFields ?? [];
  const targetFields = targetCategory.metadataFields ?? [];
  const sourceKeys = new Set(sourceFields.map(field => field.key));
  const keyMap = new Map<string, string>();
  for (const field of sourceFields) {
    const match = targetFields.find(target => target.label.trim().toLowerCase() === field.label.trim().toLowerCase());
    if (match) keyMap.set(field.key, match.key);
  }

  let droppedCount = 0;
  const moved = logs.map(log => {
    if (!log.metadata) return log;
    let dropped = false;
    const metadata: Record<string, string | number> = {};
    for (const [key, value] of Object.entries(log.metadata)) {
      if (!sourceKeys.has(key)) metadata[key] = value;
      else if (keyMap.has(key)) metadata[keyMap.get(key) as string] = value;
      else dropped = true;
    }
    if (dropped) droppedCount += 1;
    return { ...log, metadata };
  });
  return { logs: moved, droppedCount };
}

type WithSubs = Pick<BehaviorEntry, 'subBehaviors'>;

const subNameKey = (name: string) => name.replace(/\s+/g, '').toLowerCase();

/** The target's sub-behavior with the same name (capitals and spaces don't matter). "Other" goes to its "Other". */
function matchSub(sub: SubBehavior, source: WithSubs, target: WithSubs): SubBehavior | undefined {
  const subs = getSubBehaviors(target);
  if (sub.id === getOtherSubId(source)) return subs.find(other => other.id === getOtherSubId(target));
  return subs.find(other => subNameKey(other.name) === subNameKey(sub.name));
}

/**
 * Sub-behavior tags go by id, and each behaviour makes its own ids, so moved logs get the target's sub with the same
 * name. A log whose sub has no match keeps its old id: it shows untagged, and gets its sub back if it is moved back.
 */
export function retagMovedLogs(logs: LogEntry[], source: WithSubs, target: WithSubs): LogEntry[] {
  const ids = new Map(getSubBehaviors(source).map(sub => [sub.id, matchSub(sub, source, target)?.id]));
  return logs.map(log => {
    const subId = log.subId ? ids.get(log.subId) : undefined;
    return subId && subId !== log.subId ? { ...log, subId } : log;
  });
}

export interface MovedSubs {
  /** Logs that keep their sub-behavior, and the names of those subs. */
  keptCount: number;
  kept: string[];
  /** Logs that lose it because the target has no sub with that name. */
  lostCount: number;
  lost: string[];
}

/** What moving `source`'s logs into `target` does to their sub-behaviors. Time under "Other" isn't counted as lost. */
export function describeMovedSubs(source: Pick<BehaviorEntry, 'logs' | 'subBehaviors'>, target: WithSubs): MovedSubs {
  const result: MovedSubs = { keptCount: 0, kept: [], lostCount: 0, lost: [] };
  const otherId = getOtherSubId(source);
  for (const log of source.logs) {
    const sub = findSub(source, log.subId);
    if (!sub) continue;
    const match = matchSub(sub, source, target);
    if (!match && sub.id === otherId) continue;
    const names = match ? result.kept : result.lost;
    if (match) result.keptCount += 1;
    else result.lostCount += 1;
    if (!names.includes(sub.name)) names.push(sub.name);
  }
  return result;
}

/** Behaviour list after moving every log of `fromId` into `toId` (logs ordered by time, last time recomputed). */
export function mergeBehaviorLogsInto(
  behaviors: BehaviorEntry[],
  categories: Category[],
  fromId: string,
  toId: string,
  archiveSource: boolean,
  now: number,
): BehaviorEntry[] {
  const from = behaviors.find(b => b.id === fromId);
  const to = behaviors.find(b => b.id === toId);
  if (!from || !to || fromId === toId) return behaviors;
  const { logs: moved } = prepareMovedLogs(
    retagMovedLogs(from.logs, from, to),
    categories.find(c => c.id === from.categoryId),
    categories.find(c => c.id === to.categoryId),
  );
  const logs = [...to.logs, ...moved].sort((a, b) => a.timestamp - b.timestamp);
  const lastEnd = (list: LogEntry[]) =>
    list.length > 0 ? Math.max(...list.map(log => log.endTimestamp ?? log.timestamp)) : null;
  return behaviors.map(b => {
    if (b.id === toId) return { ...b, logs, lastTimestamp: lastEnd(logs) };
    if (b.id === fromId) {
      return { ...b, logs: [], lastTimestamp: null, ...(archiveSource ? { archivedAt: now } : {}) };
    }
    return b;
  });
}
