import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { useBehaviorStore } from '../store/behavior-store';
import { useSettingsStore } from '../store/settings-store';
import { useUpNextStore } from '../store/up-next-store';
import { isApplyingCloudRecords } from '../utils/cloud-sync';
import { syncUpNextNotifications } from '../utils/up-next-notifications';
import { queueNextAfterLog } from '../utils/up-next-queue';
import { getNewQueueingLogs, getQueueingLog, isUpNextOver } from '../utils/up-next-utils';

/** Queues behaviours when one that lines up others is logged, and clears those that were done or whose day is over. */
export function useUpNextQueue(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    const clean = () => {
      // Mid-sync the stores can be a step apart; wait for the next change.
      if (isApplyingCloudRecords()) return;
      const { items, remove } = useUpNextStore.getState();
      if (items.length === 0) return;
      const { behaviors } = useBehaviorStore.getState();
      const { dayCutoffHour } = useSettingsStore.getState();
      const over = items.filter(item => isUpNextOver(item, behaviors, Date.now(), dayCutoffHour));
      if (over.length > 0) remove(over.map(item => item.id));
    };
    const notify = () => {
      if (Platform.OS === 'web') return;
      const { behaviors } = useBehaviorStore.getState();
      const items = useUpNextStore.getState().items.filter(item => getQueueingLog(item, behaviors));
      void syncUpNextNotifications(items, behaviors);
    };
    clean();
    notify();
    const unsubscribeBehaviors = useBehaviorStore.subscribe((state, previous) => {
      if (state.behaviors === previous.behaviors || isApplyingCloudRecords()) return;
      clean();
      for (const { behavior, log } of getNewQueueingLogs(previous.behaviors, state.behaviors)) {
        queueNextAfterLog(behavior.id, log.id);
      }
      // Deleting the log takes back the notification of what it queued.
      if (useUpNextStore.getState().items.some(item => item.readyAt > Date.now())) notify();
    });
    const unsubscribeItems = useUpNextStore.subscribe((state, previous) => {
      if (state.items !== previous.items) notify();
    });
    const appState = AppState.addEventListener('change', state => {
      if (state === 'active') clean();
    });
    return () => {
      unsubscribeBehaviors();
      unsubscribeItems();
      appState.remove();
    };
  }, [ready]);
}
