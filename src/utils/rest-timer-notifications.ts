import * as Notifications from 'expo-notifications';
import { setupReminderNotifications } from './reminder-notifications';
import type { RestSession } from './rest-timer-utils';

export const REST_NOTIFICATION_ID = 'rest-timer-done';
export const REST_NOTIFICATION_KIND = 'rest-timer';
const REST_CHANNEL_ID = 'rest-timer';
const REST_BUZZ_CHANNEL_ID = 'rest-timer-buzz';
export const REST_VIBRATION_PATTERN = [0, 400, 200, 400, 200, 600];

let channelsPromise: Promise<unknown> | null = null;

function ensureChannels(): Promise<unknown> {
  if (process.env.EXPO_OS !== 'android') return Promise.resolve();
  if (!channelsPromise) {
    channelsPromise = Promise.all([
      Notifications.setNotificationChannelAsync(REST_CHANNEL_ID, {
        name: 'Rest timer',
        description: 'When a rest between sets is over',
        importance: Notifications.AndroidImportance.HIGH,
        enableVibrate: true,
        vibrationPattern: REST_VIBRATION_PATTERN,
      }),
      Notifications.setNotificationChannelAsync(REST_BUZZ_CHANNEL_ID, {
        name: 'Rest timer (buzz only)',
        description: 'When a rest between sets is over, without sound',
        importance: Notifications.AndroidImportance.HIGH,
        sound: null,
        enableVibrate: true,
        vibrationPattern: REST_VIBRATION_PATTERN,
      }),
    ]).catch(error => {
      channelsPromise = null;
      throw error;
    });
  }
  return channelsPromise;
}

/** Schedules the "Rest over" push for the end of the rest, so it buzzes even when Recupero is closed. */
export async function scheduleRestDoneNotification(session: RestSession, behaviorName: string): Promise<void> {
  await setupReminderNotifications();
  await ensureChannels();
  await Notifications.cancelScheduledNotificationAsync(REST_NOTIFICATION_ID).catch(() => {});
  if (session.endsAt <= Date.now()) return;
  await Notifications.scheduleNotificationAsync({
    identifier: REST_NOTIFICATION_ID,
    content: {
      title: `Rest over · ${behaviorName}`,
      body: 'Go for your next set',
      data: { kind: REST_NOTIFICATION_KIND, behaviorId: session.behaviorId, alert: session.alert ?? 'sound' },
      ...(session.alert === 'buzz' ? {} : { sound: 'default' }),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(session.endsAt),
      channelId: session.alert === 'buzz' ? REST_BUZZ_CHANNEL_ID : REST_CHANNEL_ID,
    },
  });
}

/** Cancels the pending "Rest over" push (Skip, or a new rest) and clears a shown one. */
export async function cancelRestDoneNotification(): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(REST_NOTIFICATION_ID).catch(() => {});
  await Notifications.dismissNotificationAsync(REST_NOTIFICATION_ID).catch(() => {});
}
