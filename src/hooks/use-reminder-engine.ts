import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';
import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { useBehaviorStore } from '../store/behavior-store';
import { useCuesStore } from '../store/cues-store';
import { useNeedsStore } from '../store/needs-store';
import { usePendingLogsStore } from '../store/pending-logs-store';
import { useSettingsStore } from '../store/settings-store';
import { useSunlightStore } from '../store/sunlight-store';
import { useTimerStore } from '../store/timer-store';
import type { RootStackParamList } from '../types/navigation';
import { syncAppOpenWatches } from '../utils/app-open-watches';
import { isCooldownNotificationData } from '../utils/cooldown-notification-utils';
import { checkNeedPausesHere, getActiveNeedPauseRegions } from '../utils/need-pause-sync';
import { handleBackgroundNotificationAction, isBackgroundNotificationAction } from '../utils/notification-actions';
import {
  getOneOffPlaceGeofenceRegions,
  getPlaceTaskGeofenceWatches,
  PLACE_TASK_NOTIFICATION_KIND,
} from '../utils/place-task-utils';
import { isPlaceVisitNotificationData, openPlaceVisit } from '../utils/place-visit-notifications';
import { getAutoLogPlaceWatches } from '../utils/place-visit-utils';
import { completeDuePlaceTasks, syncReminderGeofences } from '../utils/reminder-geofencing';
import {
  scheduleDelayedReminder,
  setupReminderNotifications,
  syncTimeReminders,
} from '../utils/reminder-notifications';
import {
  getNewlyLoggedBehaviors,
  getNewlySavedPendingBehaviorIds,
  getReminderScheduleSignature,
  getRemindersForLoggedBehavior,
  isReminderNotificationData,
  parseReminderAction,
} from '../utils/reminder-utils';
import { isSunlightPlaceAlertData } from '../utils/sunlight-place-alert-utils';
import {
  getSunlightGeofenceRegions,
  getSunlightPinGeofenceRegions,
  SUNLIGHT_PIN_RADIUS_M,
} from '../utils/sunlight-utils';
import { isTimerNotificationData, isTimerRunning } from '../utils/timer-notification-utils';
import { dismissRunningTimerNotification } from '../utils/timer-notifications';
import { isUpNextNotificationData } from '../utils/up-next-notifications';

const NAVIGATION_RETRY_MS = 250;
const NAVIGATION_MAX_RETRIES = 20;

/** Places other features want arrive/leave events for: place tasks and auto-logged places. */
function getExtraGeofenceWatches() {
  const { behaviors, tasks } = useBehaviorStore.getState();
  return [...getPlaceTaskGeofenceWatches(tasks), ...getAutoLogPlaceWatches(behaviors)];
}

/** Sunlight's own small geofences around every indoor place (not floored to 100 m like reminders), and paused needs'. */
function getExtraGeofenceRegions() {
  const { places } = useCuesStore.getState();
  const { enabled, outdoorPlaceIds, exitExtraM, pause } = useSunlightStore.getState();
  return [
    ...getOneOffPlaceGeofenceRegions(useBehaviorStore.getState().tasks),
    ...getSunlightGeofenceRegions(enabled, places, outdoorPlaceIds, exitExtraM),
    ...(enabled ? getSunlightPinGeofenceRegions(pause, SUNLIGHT_PIN_RADIUS_M, Date.now()) : []),
    ...getActiveNeedPauseRegions(),
  ];
}

function getGeofenceOptions() {
  const { reminderRadiusM, placeDwellMin } = useSettingsStore.getState();
  return { radiusM: reminderRadiusM, dwellMin: placeDwellMin };
}

async function syncAll() {
  const { cues, places } = useCuesStore.getState();
  const { behaviors } = useBehaviorStore.getState();
  await Promise.all([
    syncTimeReminders(cues, places, behaviors).catch(error => console.warn('Time reminder sync failed', error)),
    syncReminderGeofences(cues, places, getExtraGeofenceWatches(), getExtraGeofenceRegions()).catch(error =>
      console.warn('Geofence sync failed', error),
    ),
    syncAppOpenWatches(cues, places, behaviors).catch(error => console.warn('App-open reminder sync failed', error)),
  ]);
}

/** Re-sync scheduled reminders and geofences now, e.g. after the user grants a permission. */
export function resyncReminders(): Promise<void> {
  return syncAll();
}

/**
 * Keeps scheduled time reminders and place geofences in sync with the Reminders list,
 * schedules "after behaviour" reminders when a behaviour is logged, and opens the log
 * screen when a reminder notification is tapped.
 */
export function useReminderEngine(
  ready: boolean,
  navigationRef: NavigationContainerRefWithCurrent<RootStackParamList>,
) {
  const lastSignature = useRef<string | null>(null);
  const handledResponseIds = useRef(new Set<string>());
  const lastResponse = Notifications.useLastNotificationResponse();

  useEffect(() => {
    if (!ready) return;
    setupReminderNotifications().catch(() => undefined);

    const syncIfChanged = () => {
      const { cues, places } = useCuesStore.getState();
      const { behaviors } = useBehaviorStore.getState();
      const signature = getReminderScheduleSignature(
        cues,
        places,
        behaviors,
        getExtraGeofenceWatches(),
        getExtraGeofenceRegions(),
        getGeofenceOptions(),
      );
      if (signature === lastSignature.current) return;
      lastSignature.current = signature;
      void syncAll();
    };
    syncIfChanged();

    // Place tasks need a stay of N minutes; whoever is still there when the app opens gets them ticked.
    const checkPlaceTaskStays = () => {
      completeDuePlaceTasks().catch(error => console.warn('Place task check failed', error));
    };
    const checkNeedPauses = () => {
      if (Platform.OS === 'web') return;
      checkNeedPausesHere().catch(error => console.warn('Need pause check failed', error));
    };
    checkPlaceTaskStays();
    checkNeedPauses();
    const appStateSubscription = AppState.addEventListener('change', state => {
      if (state !== 'active') return;
      checkPlaceTaskStays();
      checkNeedPauses();
    });

    const unsubscribeCues = useCuesStore.subscribe(syncIfChanged);
    const unsubscribeSettings = useSettingsStore.subscribe(syncIfChanged);
    const unsubscribeSunlight = useSunlightStore.subscribe((state, previous) => {
      if (
        state.enabled !== previous.enabled ||
        state.outdoorPlaceIds !== previous.outdoorPlaceIds ||
        state.exitExtraM !== previous.exitExtraM ||
        state.pause?.pin !== previous.pause?.pin
      ) {
        syncIfChanged();
      }
    });
    const unsubscribeNeeds = useNeedsStore.subscribe((state, previous) => {
      if (state.needs !== previous.needs) syncIfChanged();
    });
    const unsubscribeBehaviors = useBehaviorStore.subscribe((state, previous) => {
      if (state.tasks !== previous.tasks) syncIfChanged();
      if (state.behaviors === previous.behaviors) return;
      syncIfChanged();
      const { cues, places } = useCuesStore.getState();
      for (const { behaviorId } of getNewlyLoggedBehaviors(previous.behaviors, state.behaviors)) {
        for (const { cue, delayMin } of getRemindersForLoggedBehavior(cues, behaviorId, state.behaviors)) {
          scheduleDelayedReminder(cue, delayMin, places, state.behaviors).catch(error =>
            console.warn('Habit reminder failed', error),
          );
        }
      }
    });
    // A log saved for later has no time yet, so its habit reminders start when it is saved.
    const unsubscribePending = usePendingLogsStore.subscribe((state, previous) => {
      if (state.pendingLogs === previous.pendingLogs) return;
      const { cues, places } = useCuesStore.getState();
      const { behaviors } = useBehaviorStore.getState();
      for (const behaviorId of getNewlySavedPendingBehaviorIds(previous.pendingLogs, state.pendingLogs)) {
        for (const { cue, delayMin } of getRemindersForLoggedBehavior(cues, behaviorId, behaviors)) {
          scheduleDelayedReminder(cue, delayMin, places, behaviors).catch(error =>
            console.warn('Habit reminder failed', error),
          );
        }
      }
    });
    // A timer started from a notification shows an ongoing notification; clear it once the timer stops in the app.
    const unsubscribeTimer = useTimerStore.subscribe((state, previous) => {
      if (isTimerRunning(previous) && !isTimerRunning(state)) {
        dismissRunningTimerNotification().catch(() => undefined);
      }
    });
    return () => {
      appStateSubscription.remove();
      unsubscribeCues();
      unsubscribeSettings();
      unsubscribeSunlight();
      unsubscribeNeeds();
      unsubscribeBehaviors();
      unsubscribePending();
      unsubscribeTimer();
    };
  }, [ready]);

  useEffect(() => {
    if (!ready || !lastResponse) return;
    const { notification, actionIdentifier } = lastResponse;
    const responseId = `${notification.request.identifier}:${notification.date}:${actionIdentifier}`;
    if (handledResponseIds.current.has(responseId)) return;
    const data = notification.request.content.data;
    if (data?.kind === PLACE_TASK_NOTIFICATION_KIND) {
      handledResponseIds.current.add(responseId);
      if (navigationRef.isReady()) navigationRef.navigate('Tasks');
      Notifications.dismissNotificationAsync(notification.request.identifier).catch(() => undefined);
      return;
    }
    if (isSunlightPlaceAlertData(data)) {
      handledResponseIds.current.add(responseId);
      if (navigationRef.isReady()) navigationRef.navigate('Sunlight');
      return;
    }
    if (isUpNextNotificationData(data)) {
      handledResponseIds.current.add(responseId);
      if (navigationRef.isReady()) {
        navigationRef.navigate('BehaviorLog', { behaviorId: data.behaviorId, initialMode: 'log' });
      }
      return;
    }
    if (isPlaceVisitNotificationData(data) && !isBackgroundNotificationAction({ actionIdentifier, data })) {
      handledResponseIds.current.add(responseId);
      openPlaceVisit(data.visitId)
        .then(log => {
          if (!navigationRef.isReady()) return;
          if (log) navigationRef.navigate('BehaviorLog', { ...log, initialMode: 'log' });
          else navigationRef.navigate('Home');
        })
        .catch(error => console.warn('Opening a place visit failed', error));
      return;
    }
    // Cooldown alerts run in useCooldownAlerts.
    if (isCooldownNotificationData(data)) return;
    if (isTimerNotificationData(data) || isBackgroundNotificationAction({ actionIdentifier, data })) {
      handledResponseIds.current.add(responseId);
      if (actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) {
        // In the background the notification task already ran this button; only run it here in the foreground.
        if (AppState.currentState === 'active') {
          handleBackgroundNotificationAction({
            actionIdentifier,
            notificationId: notification.request.identifier,
            notificationDate: notification.date,
            data,
          }).catch(error => console.warn('Notification action failed', error));
        }
        return;
      }
      if (navigationRef.isReady()) navigationRef.navigate('Timer');
      return;
    }
    if (!isReminderNotificationData(data)) return;
    handledResponseIds.current.add(responseId);

    const behaviors = useBehaviorStore.getState().behaviors;
    const action = parseReminderAction(actionIdentifier);
    const chosenId = action.kind === 'log' ? action.behaviorId : data.behaviorIds[0];
    const behaviorId = behaviors.some(behavior => behavior.id === chosenId)
      ? chosenId
      : data.behaviorIds.find(id => behaviors.some(behavior => behavior.id === id));

    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const open = () => {
      if (!navigationRef.isReady()) {
        if (attempts++ < NAVIGATION_MAX_RETRIES) timer = setTimeout(open, NAVIGATION_RETRY_MS);
        return;
      }
      if (behaviorId) {
        navigationRef.navigate('BehaviorLog', {
          behaviorId,
          initialMode: 'log',
          initialCues: data.cueRef ? [data.cueRef] : undefined,
        });
      } else {
        navigationRef.navigate('Reminders');
      }
      Notifications.dismissNotificationAsync(notification.request.identifier).catch(() => undefined);
    };
    open();
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [ready, lastResponse, navigationRef]);
}
