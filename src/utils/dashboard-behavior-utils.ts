import type { BehaviorEntry } from '../types/behavior';
import { MS_PER_DAY } from './date-utils';

const RECENT_DAYS = 30;

/**
 * The behavior a Log widget shows: the picked one, or the one logged by hand most often lately. A picked behavior
 * that was deleted, archived or is hidden gives undefined, so the button never logs something else.
 */
export function pickWidgetBehavior(
  behaviors: readonly BehaviorEntry[],
  target: string | undefined,
  hidePrivate: boolean,
  now = Date.now(),
): BehaviorEntry | undefined {
  const usable = behaviors.filter(behavior => behavior.archivedAt == null && !(hidePrivate && behavior.private));
  if (target) return usable.find(behavior => behavior.id === target);
  const count = (behavior: BehaviorEntry) =>
    behavior.logs.filter(log => log.source == null && log.timestamp > now - RECENT_DAYS * MS_PER_DAY).length;
  let best: BehaviorEntry | undefined;
  let bestCount = -1;
  for (const behavior of usable) {
    // Undesirable behaviors are never offered by themselves.
    if (behavior.type === 'undesirable' || behavior.batch) continue;
    const logs = count(behavior);
    if (logs > bestCount) {
      best = behavior;
      bestCount = logs;
    }
  }
  return best;
}
