import * as Notifications from 'expo-notifications';
import type { BehaviorEntry, Category } from '../types/behavior';
import {
  COOLDOWN_ID_PREFIX,
  COOLDOWN_LATER_ACTION_ID,
  COOLDOWN_LOG_ACTION_ID,
  COOLDOWN_NOTIFICATION_KIND,
  COOLDOWN_TIMER_ACTION_ID,
  type CooldownAlert,
  getCooldownAlertContent,
  isCooldownNotificationData,
} from './cooldown-notification-utils';
import { hasNotificationPermission, setupReminderNotifications } from './reminder-notifications';
import { SNOOZE_MINUTES } from './reminder-utils';

const CHANNEL_ID = 'cooldowns';
const REST_CATEGORY = 'cooldown-rest';
const SNOOZE_ID_PREFIX = 'cooldown-later:';

let setupPromise: Promise<unknown> | null = null;

function setup(): Promise<unknown> {
  if (!setupPromise) {
    setupPromise = Promise.all([
      setupReminderNotifications(),
      process.env.EXPO_OS === 'android'
        ? Notifications.setNotificationChannelAsync(CHANNEL_ID, {
            name: 'Cooldowns',
            description: "When a behavior's cooldown ends",
            importance: Notifications.AndroidImportance.HIGH,
          })
        : undefined,
      Notifications.setNotificationCategoryAsync(REST_CATEGORY, [
        { identifier: COOLDOWN_TIMER_ACTION_ID, buttonTitle: 'Start timer', options: { opensAppToForeground: false } },
        { identifier: COOLDOWN_LOG_ACTION_ID, buttonTitle: 'Log', options: { opensAppToForeground: true } },
        { identifier: COOLDOWN_LATER_ACTION_ID, buttonTitle: 'Later', options: { opensAppToForeground: false } },
      ]),
    ]).catch(error => {
      setupPromise = null;
      throw error;
    });
  }
  return setupPromise;
}

function schedule({ id, at, title, body, data, actions }: CooldownAlert): Promise<string> {
  return Notifications.scheduleNotificationAsync({
    identifier: id,
    content: { title, body, data, categoryIdentifier: actions ? REST_CATEGORY : undefined },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(at),
      channelId: CHANNEL_ID,
    },
  });
}

/** Replaces every planned cooldown alert with `alerts`. A "Later" one stays. */
export async function syncCooldownAlerts(alerts: CooldownAlert[]): Promise<void> {
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    pending
      .filter(request => request.identifier.startsWith(COOLDOWN_ID_PREFIX))
      .map(request => Notifications.cancelScheduledNotificationAsync(request.identifier)),
  );
  if (alerts.length === 0 || !(await hasNotificationPermission())) return;
  await setup();
  for (const alert of alerts) await schedule(alert);
}

/** "Later": the same alert again in half an hour. */
export async function snoozeCooldownAlert(
  behavior: BehaviorEntry,
  categories: readonly Category[],
  now: number,
): Promise<void> {
  await setup();
  await schedule({
    id: `${SNOOZE_ID_PREFIX}${behavior.id}`,
    at: now + SNOOZE_MINUTES * 60_000,
    data: { kind: COOLDOWN_NOTIFICATION_KIND, behaviorIds: [behavior.id] },
    ...getCooldownAlertContent(behavior, categories),
  });
}

/** The behavior was logged or started: clears its alert on screen and a "Later" one still to come. */
export async function clearCooldownAlert(behaviorId: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(`${SNOOZE_ID_PREFIX}${behaviorId}`).catch(() => undefined);
  const presented = await Notifications.getPresentedNotificationsAsync();
  await Promise.all(
    presented
      .filter(({ request }) => {
        const { data } = request.content;
        return isCooldownNotificationData(data) && data.behaviorIds.length === 1 && data.behaviorIds[0] === behaviorId;
      })
      .map(({ request }) => Notifications.dismissNotificationAsync(request.identifier)),
  );
}
