import * as Notifications from 'expo-notifications';
import { useCuesStore } from '../store/cues-store';
import { useSunlightStore } from '../store/sunlight-store';
import { hasNotificationPermission, REMINDER_CHANNEL_ID, setupReminderNotifications } from './reminder-notifications';
import {
  getSunlightArriveAlertId,
  getSunlightPlaceAlertContent,
  isSunUpAt,
  SUNLIGHT_PLACE_ALERT_KIND,
  shouldSendSunlightPlaceAlert,
} from './sunlight-place-alert-utils';
import { getSunReferencePoint } from './sunlight-utils';

const channel = process.env.EXPO_OS === 'android' ? { channelId: REMINDER_CHANNEL_ID } : {};

/**
 * Tells you Sunlight saw you arrive at or leave a saved indoor place. Called from the geofence task (also with
 * the app closed). Arriving waits the "Stay to count as arrived" time first, like the count itself, so driving
 * past a place says nothing; leaving before that wait is over cancels it and skips the "Left" alert too.
 */
export async function notifySunlightPlaceEvent(
  kind: 'enter' | 'exit',
  placeId: string,
  now = Date.now(),
): Promise<void> {
  const { enabled, placeAlerts, pause, enterDwellMin, samples } = useSunlightStore.getState();
  if (!shouldSendSunlightPlaceAlert({ enabled, placeAlerts, pause, now })) return;
  if (!(await hasNotificationPermission())) return;
  const { places } = useCuesStore.getState();
  const place = places.find(candidate => candidate.id === placeId);
  if (!place) return;
  await setupReminderNotifications();
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  const arriveId = getSunlightArriveAlertId(placeId);
  const arrivePending = pending.some(request => request.identifier === arriveId);

  if (kind === 'enter') {
    if (arrivePending) return;
    const content = {
      ...getSunlightPlaceAlertContent('enter', place.name, true),
      data: { kind: SUNLIGHT_PLACE_ALERT_KIND, placeId },
    };
    const seconds = Math.round(enterDwellMin * 60);
    await Notifications.scheduleNotificationAsync({
      identifier: arriveId,
      content,
      trigger:
        seconds > 0
          ? { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, ...channel }
          : process.env.EXPO_OS === 'android'
            ? { channelId: REMINDER_CHANNEL_ID }
            : null,
    });
    return;
  }

  if (arrivePending) {
    // Left before the stay counted as arriving (driving past): no "Arrived" and no "Left".
    await Notifications.cancelScheduledNotificationAsync(arriveId);
    return;
  }
  const sunUp = isSunUpAt(now, getSunReferencePoint(samples, places));
  await Notifications.scheduleNotificationAsync({
    content: {
      ...getSunlightPlaceAlertContent('exit', place.name, sunUp),
      data: { kind: SUNLIGHT_PLACE_ALERT_KIND, placeId },
    },
    trigger: process.env.EXPO_OS === 'android' ? { channelId: REMINDER_CHANNEL_ID } : null,
  });
}
