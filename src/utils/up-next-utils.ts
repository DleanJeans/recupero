import type { UpNextItem } from '../store/up-next-store';
import type { BehaviorEntry, LogEntry } from '../types/behavior';
import { toDateString } from './date-utils';
import { getLogEndTimestamp } from './log-utils';

const MS_PER_MINUTE = 60_000;

/** Waits offered in the behaviour form, in minutes. Tapping the chip goes to the next one. */
export const QUEUE_DELAY_OPTIONS = [0, 15, 30, 60, 120] as const;

export function nextQueueDelay(delayMin: number): number {
  return QUEUE_DELAY_OPTIONS.find(option => option > delayMin) ?? QUEUE_DELAY_OPTIONS[0];
}

export function formatQueueDelay(delayMin: number): string {
  if (delayMin <= 0) return 'Right away';
  return delayMin % 60 === 0 ? `in ${delayMin / 60} h` : `in ${delayMin} min`;
}

const isOnDay = (timestamp: number, dateStr: string, dayCutoffHour: number) =>
  toDateString(new Date(timestamp), dayCutoffHour) === dateStr;

/** The behaviours a log of `behavior` would queue on the day of `at`, in the order set in the form. */
export function getQueueTargets(
  behavior: BehaviorEntry,
  behaviors: ReadonlyArray<BehaviorEntry>,
  at: number,
  dayCutoffHour = 0,
): { behavior: BehaviorEntry; delayMin: number }[] {
  const { queueNext } = behavior;
  if (!queueNext) return [];
  const dateStr = toDateString(new Date(at), dayCutoffHour);
  return queueNext.items.flatMap(({ behaviorId, delayMin }) => {
    const target = behaviors.find(candidate => candidate.id === behaviorId);
    if (!target || target.archivedAt != null || target.id === behavior.id) return [];
    const done =
      queueNext.skipIfDone &&
      target.logs.some(log => !log.batchBehaviorId && isOnDay(getLogEndTimestamp(log), dateStr, dayCutoffHour));
    return done ? [] : [{ behavior: target, delayMin }];
  });
}

export const getUpNextItemId = (logId: string, behaviorId: string) => `${logId}:${behaviorId}`;

/** The log that queued the item, while it still exists: deleting it takes back what it queued. */
export function getQueueingLog(item: UpNextItem, behaviors: ReadonlyArray<BehaviorEntry>): LogEntry | undefined {
  return behaviors.find(behavior => behavior.id === item.afterBehaviorId)?.logs.find(log => log.id === item.afterLogId);
}

/** Up next items for a new log. Nothing for a log of another day, or for behaviours already waiting. */
export function buildUpNextItems(
  behavior: BehaviorEntry,
  log: LogEntry,
  behaviors: ReadonlyArray<BehaviorEntry>,
  waiting: ReadonlyArray<UpNextItem>,
  now: number,
  dayCutoffHour = 0,
): UpNextItem[] {
  const endedAt = getLogEndTimestamp(log);
  if (!isOnDay(endedAt, toDateString(new Date(now), dayCutoffHour), dayCutoffHour)) return [];
  return getQueueTargets(behavior, behaviors, now, dayCutoffHour)
    .filter(target => !waiting.some(item => item.behaviorId === target.behavior.id && getQueueingLog(item, behaviors)))
    .map(target => ({
      id: getUpNextItemId(log.id, target.behavior.id),
      behaviorId: target.behavior.id,
      afterBehaviorId: behavior.id,
      afterLogId: log.id,
      queuedAt: now,
      readyAt: endedAt + target.delayMin * MS_PER_MINUTE,
    }));
}

/** Logs in `next` that weren't in `previous`, of behaviours that queue others. Tracked and imported logs don't count. */
export function getNewQueueingLogs(
  previous: ReadonlyArray<BehaviorEntry>,
  next: ReadonlyArray<BehaviorEntry>,
): { behavior: BehaviorEntry; log: LogEntry }[] {
  return next.flatMap(behavior => {
    if (!behavior.queueNext) return [];
    const before = previous.find(candidate => candidate.id === behavior.id);
    if (!before || before.logs === behavior.logs) return [];
    const known = new Set(before.logs.map(log => log.id));
    return behavior.logs
      .filter(log => !known.has(log.id) && log.source == null && !log.batchBehaviorId)
      .map(log => ({ behavior, log }));
  });
}

/** Whether the item was done (logged since it was queued) or its day is over, so it can go for good. */
export function isUpNextOver(
  item: UpNextItem,
  behaviors: ReadonlyArray<BehaviorEntry>,
  now: number,
  dayCutoffHour = 0,
): boolean {
  const lastsUntil = Math.max(item.queuedAt, item.readyAt);
  if (now > lastsUntil && !isOnDay(lastsUntil, toDateString(new Date(now), dayCutoffHour), dayCutoffHour)) return true;
  // Doing it any time after the log that queued it counts, e.g. both logged together for an hour ago. The log form
  // saves whole minutes, so compare from the start of the minute.
  const source = getQueueingLog(item, behaviors);
  const from = Math.min(item.queuedAt, source ? getLogEndTimestamp(source) : item.queuedAt);
  const since = Math.floor(from / MS_PER_MINUTE) * MS_PER_MINUTE;
  const target = behaviors.find(behavior => behavior.id === item.behaviorId);
  return (
    target?.logs.some(log => log.id !== item.afterLogId && !log.batchBehaviorId && getLogEndTimestamp(log) >= since) ??
    false
  );
}

/** Items to show, soonest first: not over, and both the behaviour and the log that queued it still exist. */
export function getVisibleUpNext(
  items: ReadonlyArray<UpNextItem>,
  behaviors: ReadonlyArray<BehaviorEntry>,
  now: number,
  { dayCutoffHour = 0, hidePrivate = false }: { dayCutoffHour?: number; hidePrivate?: boolean } = {},
): { item: UpNextItem; behavior: BehaviorEntry; after: BehaviorEntry }[] {
  return items
    .flatMap(item => {
      const behavior = behaviors.find(candidate => candidate.id === item.behaviorId);
      const after = behaviors.find(candidate => candidate.id === item.afterBehaviorId);
      if (!behavior || behavior.archivedAt != null || (hidePrivate && behavior.private)) return [];
      if (!after || !getQueueingLog(item, behaviors)) return [];
      return isUpNextOver(item, behaviors, now, dayCutoffHour) ? [] : [{ item, behavior, after }];
    })
    .sort((a, b) => a.item.readyAt - b.item.readyAt);
}
