import type { BehaviorEntry } from '../types/behavior';
import type { TaskEntry } from '../types/task';
import { getTaskList, getTasksForDate, isTaskCompleteOnDate, isTaskFocusedOn } from './task-utils';

/** Tasks on the dashboard: open Buy tasks, then Today's 3, then the rest of Next up, with the done ones last. */
export function getDashboardTasks(
  tasks: TaskEntry[] | undefined,
  behaviors: readonly BehaviorEntry[],
  today: string,
  dayCutoffHour: number,
): TaskEntry[] {
  const behaviorById = new Map(behaviors.map(behavior => [behavior.id, behavior]));
  const rank = (task: TaskEntry) => {
    if (isTaskCompleteOnDate(task, today)) return 3;
    if (task.inventoryItemId) return 0;
    return isTaskFocusedOn(task, today) ? 1 : 2;
  };
  return getTasksForDate(tasks, today, dayCutoffHour)
    .filter(
      task =>
        task.inventoryItemId != null ||
        getTaskList(task, task.behaviorId ? behaviorById.get(task.behaviorId) : undefined) === 'next',
    )
    .sort((a, b) => rank(a) - rank(b) || (a.startTime ?? '99').localeCompare(b.startTime ?? '99'));
}
