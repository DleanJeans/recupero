import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useBehaviorStore } from '../store/behavior-store';
import { useTimerStore } from '../store/timer-store';
import type { RootStackParamList } from '../types/navigation';
import { navigateWhenReady } from '../utils/navigate-when-ready';
import {
  alertSprintDone,
  cancelSprintNotification,
  SPRINT_NOTIFICATION_KIND,
  scheduleSprintNotification,
} from '../utils/sprint-alerts';
import { getPendingSprints } from '../utils/sprint-time';

/** An end this long ago was already announced by the notification: stop the timer without buzzing again. */
const LATE_MS = 5_000;

/** Ends the 2-minute timers when their time is up, keeps their "Time's up" push in step and opens it when tapped. */
export function useSprintTimer(enabled: boolean, navigationRef: NavigationContainerRefWithCurrent<RootStackParamList>) {
  const lastResponse = Notifications.useLastNotificationResponse();

  useEffect(() => {
    if (!enabled) return;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const scheduled = new Map<string, number>();

    const sync = () => {
      clearTimeout(timeout);
      const pending = getPendingSprints(useTimerStore.getState());
      for (const [behaviorId, end] of pending) {
        if (scheduled.get(behaviorId) === end) continue;
        scheduled.set(behaviorId, end);
        const name = useBehaviorStore.getState().behaviors.find(b => b.id === behaviorId)?.name ?? '2-minute timer';
        scheduleSprintNotification(behaviorId, name, end).catch(error =>
          console.warn('2-minute timer alert failed', error),
        );
      }
      for (const [behaviorId, end] of scheduled) {
        if (pending.has(behaviorId)) continue;
        scheduled.delete(behaviorId);
        // Stopped early, discarded or logged: nothing left to announce. A run-out keeps its notification.
        if (end > Date.now()) cancelSprintNotification(behaviorId);
      }
      if (pending.size === 0) return;
      const next = Math.min(...pending.values());
      timeout = setTimeout(
        () => {
          const now = Date.now();
          useTimerStore.getState().endSprints(now);
          if (now - next < LATE_MS && AppState.currentState === 'active') alertSprintDone();
        },
        Math.max(0, next - Date.now()),
      );
    };

    useTimerStore.getState().endSprints(Date.now());
    sync();
    const unsubscribe = useTimerStore.subscribe(sync);
    // Timeouts stall while the app is in the background.
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') useTimerStore.getState().endSprints(Date.now());
    });
    return () => {
      clearTimeout(timeout);
      unsubscribe();
      subscription.remove();
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !lastResponse) return;
    const { data } = lastResponse.notification.request.content;
    if (data?.kind !== SPRINT_NOTIFICATION_KIND) return;
    const behaviorId = String(data.behaviorId);
    if (useTimerStore.getState().lockedBehaviorId !== behaviorId) useTimerStore.getState().switchTo(behaviorId);
    return navigateWhenReady(navigationRef, () => navigationRef.navigate('Timer'));
  }, [enabled, lastResponse, navigationRef]);
}
