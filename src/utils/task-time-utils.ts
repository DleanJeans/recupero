import type { BehaviorEntry, Category, LogEntry } from '../types/behavior';
import type { TaskEntry } from '../types/task';
import { getFirstLinkField } from './metadata-link-utils';

function normalizeTitle(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

/** A timer that is running right now for a task (paused timers are not: their finished part is already logged). */
export interface RunningTaskTimer {
  taskId?: string;
  startTimestamp?: number;
  stopTimestamp?: number;
}

/** Every log that belongs to a task (Task field, task's own log lists, or old notes), with its behavior. */
function forEachTaskLog(
  behaviors: ReadonlyArray<BehaviorEntry>,
  categories: ReadonlyArray<Category>,
  tasks: ReadonlyArray<TaskEntry> | undefined,
  visit: (taskId: string, behavior: BehaviorEntry, log: LogEntry) => void,
): void {
  const taskIds = new Set((tasks ?? []).map(task => task.id));
  const completionLogs = new Map<string, string>();
  for (const task of tasks ?? []) {
    for (const logId of Object.values(task.completionLogIds ?? {})) completionLogs.set(logId, task.id);
    for (const logId of task.timeLogIds ?? []) completionLogs.set(logId, task.id);
  }
  // Older timer logs had the task's name written into the notes; they still count for that task.
  const taskByNotes = new Map<string, string>();
  for (const task of tasks ?? []) {
    const key = normalizeTitle(task.title);
    if (key && !taskByNotes.has(key)) taskByNotes.set(key, task.id);
  }
  const categoryById = new Map(categories.map(category => [category.id, category]));
  for (const behavior of behaviors) {
    const field = getFirstLinkField(
      behavior.categoryId ? categoryById.get(behavior.categoryId)?.metadataFields : undefined,
      'task',
    );
    for (const log of behavior.logs) {
      const linked = field ? log.metadata?.[field.key] : undefined;
      const taskId = linked != null && linked !== '' && taskIds.has(String(linked)) ? String(linked) : undefined;
      const owner = taskId ?? completionLogs.get(log.id) ?? taskByNotes.get(normalizeTitle(log.metadata?.notes));
      if (owner) visit(owner, behavior, log);
    }
  }
}

export interface TaskLogRow {
  behavior: BehaviorEntry;
  log: LogEntry;
}

/** All behavior logs of one task, newest first. */
export function getTaskLogs(
  behaviors: ReadonlyArray<BehaviorEntry>,
  categories: ReadonlyArray<Category>,
  tasks: ReadonlyArray<TaskEntry> | undefined,
  taskId: string,
): TaskLogRow[] {
  const rows: TaskLogRow[] = [];
  forEachTaskLog(behaviors, categories, tasks, (owner, behavior, log) => {
    if (owner === taskId) rows.push({ behavior, log });
  });
  return rows.sort((x, y) => y.log.timestamp - x.log.timestamp);
}

/**
 * Time spent per task, summed over every timed log linked to it: logs whose category Task field points at the task,
 * and the log made when the task was ticked. Pause/resume segments are separate logs, so paused time is never counted.
 * A running timer adds its elapsed time so far.
 */
export function getTaskTimeSpentMs(
  behaviors: ReadonlyArray<BehaviorEntry>,
  categories: ReadonlyArray<Category>,
  tasks: ReadonlyArray<TaskEntry> | undefined,
  runningTimers: ReadonlyArray<RunningTaskTimer>,
  now: number,
): Map<string, number> {
  const totals = new Map<string, number>();
  const add = (taskId: string, ms: number) => {
    if (ms > 0) totals.set(taskId, (totals.get(taskId) ?? 0) + ms);
  };
  forEachTaskLog(behaviors, categories, tasks, (owner, _behavior, log) => {
    if (log.endTimestamp != null && log.endTimestamp > log.timestamp) add(owner, log.endTimestamp - log.timestamp);
  });
  for (const timer of runningTimers) {
    if (timer.taskId && timer.startTimestamp != null && timer.stopTimestamp == null) {
      add(timer.taskId, now - timer.startTimestamp);
    }
  }
  return totals;
}

/** "1h 20m", "45m", "2m". Under a minute shows nothing (undefined) so the chip stays hidden. */
export function formatTaskTime(ms: number): string | undefined {
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return undefined;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${minutes}m`;
  return rest > 0 ? `${hours}h ${rest}m` : `${hours}h`;
}

/** "25 mins logged" for the task row; under a minute shows nothing. */
export function formatTaskLogged(ms: number): string | undefined {
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return undefined;
  return `${minutes} ${minutes === 1 ? 'min' : 'mins'} logged`;
}
