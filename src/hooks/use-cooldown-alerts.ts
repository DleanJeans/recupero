import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useBehaviorStore } from '../store/behavior-store';
import { useSettingsStore } from '../store/settings-store';
import { useTimerStore } from '../store/timer-store';
import { startWakeIndexSync } from '../store/wake-bonus-store';
import type { RootStackParamList } from '../types/navigation';
import {
  COOLDOWN_LATER_ACTION_ID,
  COOLDOWN_LOG_ACTION_ID,
  COOLDOWN_TIMER_ACTION_ID,
  getUsualSleep,
  isCooldownNotificationData,
  planCooldownAlerts,
} from '../utils/cooldown-notification-utils';
import { clearCooldownAlert, syncCooldownAlerts } from '../utils/cooldown-notifications';
import { navigateWhenReady } from '../utils/navigate-when-ready';
import { handleBackgroundNotificationAction } from '../utils/notification-actions';
import { formatTime } from '../utils/time-utils';
import { getRunningTimerIds } from '../utils/timer-utils';
import { getWakeIndex } from '../utils/wake-bonus-utils';

/** Several stores change together when a log is saved; plan once. */
const SYNC_DELAY_MS = 500;

function plan() {
  startWakeIndexSync();
  const { hidePrivate, timeFormat } = useSettingsStore.getState();
  const now = Date.now();
  const { behaviors, categories } = useBehaviorStore.getState();
  return planCooldownAlerts(behaviors, {
    now,
    categories,
    sleep: getUsualSleep(getWakeIndex()?.anchors ?? [], now),
    hidePrivate,
    runningIds: getRunningTimerIds(useTimerStore.getState()),
    active: AppState.currentState === 'active',
    formatTime: ts => formatTime(ts, timeFormat === '12h'),
  });
}

/** Keeps the "Cooldown reached" alerts in step with the logs, and opens the right screen when one is tapped. */
export function useCooldownAlerts(
  ready: boolean,
  navigationRef: NavigationContainerRefWithCurrent<RootStackParamList>,
) {
  const lastSignature = useRef<string | null>(null);
  const handledResponseIds = useRef(new Set<string>());
  const lastResponse = Notifications.useLastNotificationResponse();

  useEffect(() => {
    if (!ready) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // One sync at a time, so an older plan never lands after a newer one.
    let queue = Promise.resolve();
    const sync = () => {
      const alerts = plan();
      const signature = JSON.stringify(alerts);
      if (signature === lastSignature.current) return;
      lastSignature.current = signature;
      queue = queue
        .then(() => syncCooldownAlerts(alerts))
        .catch(error => {
          lastSignature.current = null;
          console.warn('Cooldown alert sync failed', error);
        });
    };
    const syncSoon = () => {
      clearTimeout(timer);
      timer = setTimeout(sync, SYNC_DELAY_MS);
    };
    syncSoon();

    const unsubscribeBehaviors = useBehaviorStore.subscribe((state, previous) => {
      if (state.behaviors === previous.behaviors && state.categories === previous.categories) return;
      const before = new Map(previous.behaviors.map(behavior => [behavior.id, behavior]));
      for (const behavior of state.behaviors) {
        const old = before.get(behavior.id);
        if (old && old !== behavior && old.lastTimestamp !== behavior.lastTimestamp) {
          clearCooldownAlert(behavior.id).catch(() => undefined);
        }
      }
      syncSoon();
    });
    const unsubscribeTimer = useTimerStore.subscribe((state, previous) => {
      const before = getRunningTimerIds(previous);
      for (const id of getRunningTimerIds(state)) if (!before.has(id)) clearCooldownAlert(id).catch(() => undefined);
      syncSoon();
    });
    const unsubscribeSettings = useSettingsStore.subscribe(syncSoon);
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') return;
      // The permission may have been given while away.
      lastSignature.current = null;
      syncSoon();
    });
    return () => {
      clearTimeout(timer);
      unsubscribeBehaviors();
      unsubscribeTimer();
      unsubscribeSettings();
      subscription.remove();
    };
  }, [ready]);

  useEffect(() => {
    if (!ready || !lastResponse) return;
    const { notification, actionIdentifier } = lastResponse;
    const { data } = notification.request.content;
    if (!isCooldownNotificationData(data)) return;
    const responseId = `${notification.request.identifier}:${notification.date}:${actionIdentifier}`;
    if (handledResponseIds.current.has(responseId)) return;
    handledResponseIds.current.add(responseId);
    if (actionIdentifier === COOLDOWN_TIMER_ACTION_ID || actionIdentifier === COOLDOWN_LATER_ACTION_ID) {
      // In the background the notification task already ran this button; only run it here in the foreground.
      if (AppState.currentState !== 'active') return;
      handleBackgroundNotificationAction({
        actionIdentifier,
        notificationId: notification.request.identifier,
        notificationDate: notification.date,
        data,
      }).catch(error => console.warn('Notification action failed', error));
      return;
    }
    return navigateWhenReady(navigationRef, () => {
      const [behaviorId] = data.behaviorIds;
      if (data.behaviorIds.length > 1) navigationRef.navigate('AwayReport');
      else if (useBehaviorStore.getState().behaviors.some(behavior => behavior.id === behaviorId))
        navigationRef.navigate('BehaviorLog', {
          behaviorId,
          initialMode: actionIdentifier === COOLDOWN_LOG_ACTION_ID ? 'log' : undefined,
        });
      Notifications.dismissNotificationAsync(notification.request.identifier).catch(() => undefined);
    });
  }, [ready, lastResponse, navigationRef]);
}
