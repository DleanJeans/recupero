import type { TimerSession } from '../store/timer-store';

type TimerTimes = Pick<TimerSession, 'startTimestamp' | 'stopTimestamp' | 'pausedAt'>;

const isCounting = (timer: TimerTimes) =>
  timer.startTimestamp != null && timer.stopTimestamp == null && timer.pausedAt == null;

/** The timer the sidebar shows: the open one while it runs, else a parked one that runs. `startedAt` unset = paused. */
export function getSidebarTimer(state: TimerTimes & { parked: TimerTimes[] }): { startedAt?: number } | undefined {
  const all = [state, ...state.parked];
  const running = all.find(isCounting);
  if (running) return { startedAt: running.startTimestamp };
  return all.some(timer => timer.pausedAt != null) ? {} : undefined;
}
