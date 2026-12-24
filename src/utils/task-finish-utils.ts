import { useScreenUiStore } from '../store/screen-ui-store';
import { useTimerStore } from '../store/timer-store';

/**
 * A task whose timer was started is finished on the Timer screen, so its time is logged first; the task is marked done
 * after. Returns true when that is the case: the caller then opens the Timer screen instead of ticking the task.
 */
export function prepareTimedTaskFinish(taskId: string, date: string): boolean {
  const timer = useTimerStore.getState();
  const parkedSession = timer.parked.find(session => session.taskId === taskId);
  const onScreen = timer.taskId === taskId && (timer.startTimestamp != null || timer.pausedAt != null);
  if (!onScreen && !parkedSession) return false;
  if (!onScreen && parkedSession) timer.switchTo(parkedSession.lockedBehaviorId);
  useScreenUiStore.getState().setPendingTaskFinish({ taskId, date });
  return true;
}
