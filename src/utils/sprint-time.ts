/** Length of the 2-minute timer. */
export const SPRINT_SECONDS = 120;
/** "Get ready" count before the 2 minutes start. */
export const SPRINT_READY_MS = 3000;

/** When a self-ending timer runs out. Undefined for other timers and ones already stopped or paused. */
export function getSprintEnd(timer: {
  limitSec?: number;
  startTimestamp?: number;
  stopTimestamp?: number;
}): number | undefined {
  const { limitSec, startTimestamp, stopTimestamp } = timer;
  if (limitSec == null || startTimestamp == null || stopTimestamp != null) return undefined;
  return startTimestamp + limitSec * 1000;
}

/** End time of every self-ending timer still counting, by behaviour id. */
export function getPendingSprints(
  state: Parameters<typeof getSprintEnd>[0] & {
    lockedBehaviorId?: string;
    parked: (Parameters<typeof getSprintEnd>[0] & { lockedBehaviorId: string })[];
  },
): Map<string, number> {
  const pending = new Map<string, number>();
  for (const timer of [state, ...state.parked]) {
    const end = getSprintEnd(timer);
    if (end != null && timer.lockedBehaviorId != null) pending.set(timer.lockedBehaviorId, end);
  }
  return pending;
}

/** 120 → "2:00". */
export function formatSprintClock(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
