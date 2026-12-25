import { useBehaviorStore } from '../store/behavior-store';
import { useSettingsStore } from '../store/settings-store';
import { useUpNextStore } from '../store/up-next-store';
import { buildUpNextItems } from './up-next-utils';

/** Lines up what the behaviour queues after this log. Safe to call twice for one log. */
export function queueNextAfterLog(behaviorId: string, logId: string, now = Date.now()): void {
  const { behaviors } = useBehaviorStore.getState();
  const behavior = behaviors.find(candidate => candidate.id === behaviorId);
  const log = behavior?.logs.find(candidate => candidate.id === logId);
  if (!behavior?.queueNext || !log) return;
  const { items, add } = useUpNextStore.getState();
  const { dayCutoffHour } = useSettingsStore.getState();
  add(buildUpNextItems(behavior, log, behaviors, items, now, dayCutoffHour));
}
