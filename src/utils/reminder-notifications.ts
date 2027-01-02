import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { AppState } from 'react-native';
import type { BehaviorEntry } from '../types/behavior';
import type { Cue, SavedPlace } from '../types/cue';
import { REPRO_OLD, whenAppReady } from './app-ready';
import { PLACE_TASK_NOTIFICATION_KIND } from './place-task-utils';
import { showToastForNotification } from './reminder-toast';
import {
  getDwellNotificationId,
  getReminderNotificationContent,
  getTimeReminderSchedules,
  isReminderOnCooldown,
  SNOOZE_MINUTES,
  TIME_REMINDER_ID_PREFIX,
} from './reminder-utils';
import { RANK_UP_NOTIFICATION_KIND } from './timer-live-plan-utils';

const SNOOZE_ID_PREFIX = 'reminder-snooze:';

export const REMINDER_CHANNEL_ID = 'reminders';
const LAST_FIRED_KEY = 'recupero-reminder-last-fired';

let asked = 0;
let setupPromise: Promise<void> | null = null;

/** Foreground display behaviour and the Android channel. Safe to call many times. */
export function setupReminderNotifications(): Promise<void> {
  if (!setupPromise) {
    Notifications.setNotificationHandler({
      handleNotification: async notification => {
        // The rest timer pill already buzzes in the app; "Buzz only" rests skip the banner too.
        const data = notification.request.content.data as { kind?: unknown; alert?: unknown } | undefined;
        if (data?.kind === 'rest-timer' && data.alert === 'buzz') {
          return { shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false };
        }
        // A rank up shows as a dialog in the app.
        if (data?.kind === RANK_UP_NOTIFICATION_KIND && AppState.currentState === 'active') {
          return { shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false };
        }
        // A habit reminder that arrives while the app is open shows as an in-app toast instead.
        const shownAsToast = showToastForNotification(notification);
        return {
          shouldShowBanner: !shownAsToast,
          shouldShowList: !shownAsToast,
          shouldPlaySound: !shownAsToast,
          shouldSetBadge: false,
        };
      },
    });
    setupPromise =
      process.env.EXPO_OS === 'android'
        ? Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
            name: 'Reminders',
            description: 'Place, time and habit reminders',
            importance: Notifications.AndroidImportance.HIGH,
          }).then(() => undefined)
        : Promise.resolve();
    setupPromise.catch(() => {
      setupPromise = null;
    });
  }
  return setupPromise;
}

/** Waits for the app to show first: iOS may leave this question unanswered, and it holds up Expo's other calls. */
export async function hasNotificationPermission(): Promise<boolean> {
  if (!REPRO_OLD) await whenAppReady();
  const id = ++asked;
  console.error(`REPROJS permission ${id} asked`);
  const { granted } = await Notifications.getPermissionsAsync();
  console.error(`REPROJS permission ${id} answered ${granted}`);
  return granted;
}

export async function requestNotificationPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const { granted } = await Notifications.requestPermissionsAsync();
  return granted;
}

async function buildContent(
  cue: Cue,
  places: SavedPlace[],
  behaviors: BehaviorEntry[],
): Promise<Notifications.NotificationContentInput> {
  const { title, body, data, actions } = getReminderNotificationContent(cue, places, behaviors);
  let categoryIdentifier: string | undefined;
  if (actions.length > 0) {
    categoryIdentifier = `reminder-${cue.id}`;
    await Notifications.setNotificationCategoryAsync(
      categoryIdentifier,
      actions.map(action => ({
        identifier: action.id,
        buttonTitle: action.title,
        options: { opensAppToForeground: action.opensApp },
      })),
    );
  }
  return { title, body, data, categoryIdentifier };
}

/** The notification content (and its registered button category) a reminder shows, for native callers too. */
export function buildReminderNotificationContent(
  cue: Cue,
  places: SavedPlace[],
  behaviors: BehaviorEntry[],
): Promise<Notifications.NotificationContentInput> {
  return buildContent(cue, places, behaviors);
}

async function readLastFired(): Promise<Record<string, number>> {
  try {
    const raw = await AsyncStorage.getItem(LAST_FIRED_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

/** Shows a reminder now, unless the same reminder already fired within the cooldown. */
export async function presentReminderNotification(
  cue: Cue,
  places: SavedPlace[],
  behaviors: BehaviorEntry[],
  now = Date.now(),
): Promise<boolean> {
  const lastFired = await readLastFired();
  if (isReminderOnCooldown(lastFired[cue.id], now)) return false;
  await setupReminderNotifications();
  await Notifications.scheduleNotificationAsync({
    content: await buildContent(cue, places, behaviors),
    trigger: process.env.EXPO_OS === 'android' ? { channelId: REMINDER_CHANNEL_ID } : null,
  });
  await AsyncStorage.setItem(LAST_FIRED_KEY, JSON.stringify({ ...lastFired, [cue.id]: now }));
  return true;
}

/**
 * "When I enter" reminders wait for you to stay: the notification is scheduled `dwellMin` minutes ahead and
 * cancelled if you leave first, so walking past a place doesn't fire it.
 */
export async function scheduleDwellReminder(
  cue: Cue,
  dwellMin: number,
  places: SavedPlace[],
  behaviors: BehaviorEntry[],
  now = Date.now(),
): Promise<void> {
  const identifier = getDwellNotificationId(cue.id);
  const lastFired = await readLastFired();
  if (isReminderOnCooldown(lastFired[cue.id], now)) return;
  await setupReminderNotifications();
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  // A repeated enter (geofence jitter) must not restart the clock.
  if (pending.some(request => request.identifier === identifier)) return;
  await Notifications.scheduleNotificationAsync({
    identifier,
    content: await buildContent(cue, places, behaviors),
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: Math.max(1, Math.round(dwellMin * 60)),
      channelId: REMINDER_CHANNEL_ID,
    },
  });
  // Counts as fired when it will show, so the cooldown covers the wait too.
  await AsyncStorage.setItem(LAST_FIRED_KEY, JSON.stringify({ ...lastFired, [cue.id]: now + dwellMin * 60_000 }));
}

/** You left before the stay was over: drop the pending "enter" reminders (and their cooldown). */
export async function cancelDwellReminders(cueIds: string[]): Promise<void> {
  if (cueIds.length === 0) return;
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  const cancelled = cueIds.filter(cueId =>
    pending.some(request => request.identifier === getDwellNotificationId(cueId)),
  );
  if (cancelled.length === 0) return;
  await Promise.all(
    cancelled.map(cueId => Notifications.cancelScheduledNotificationAsync(getDwellNotificationId(cueId))),
  );
  const lastFired = await readLastFired();
  for (const cueId of cancelled) delete lastFired[cueId];
  await AsyncStorage.setItem(LAST_FIRED_KEY, JSON.stringify(lastFired));
}

/** Tells the user a "Go to this location" task ticked itself off. Tapping it opens Tasks. */
export async function presentPlaceTaskNotification(content: { title: string; body: string }): Promise<void> {
  if (!(await hasNotificationPermission())) return;
  await setupReminderNotifications();
  await Notifications.scheduleNotificationAsync({
    content: { ...content, data: { kind: PLACE_TASK_NOTIFICATION_KIND } },
    trigger: process.env.EXPO_OS === 'android' ? { channelId: REMINDER_CHANNEL_ID } : null,
  });
}

/** Schedules a one-off reminder `delayMin` minutes from now (e.g. "20 min after Coffee"). */
export async function scheduleDelayedReminder(
  cue: Cue,
  delayMin: number,
  places: SavedPlace[],
  behaviors: BehaviorEntry[],
): Promise<void> {
  if (delayMin <= 0) {
    await presentReminderNotification(cue, places, behaviors);
    return;
  }
  await setupReminderNotifications();
  await Notifications.scheduleNotificationAsync({
    identifier: `reminder-after:${cue.id}`,
    content: await buildContent(cue, places, behaviors),
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: Math.round(delayMin * 60),
      channelId: REMINDER_CHANNEL_ID,
    },
  });
}

/** "Later": shows the same suggestion again in SNOOZE_MINUTES. Snoozing again replaces the pending one. */
export async function snoozeReminder(
  cue: Cue,
  places: SavedPlace[],
  behaviors: BehaviorEntry[],
  minutes = SNOOZE_MINUTES,
): Promise<void> {
  await setupReminderNotifications();
  await Notifications.scheduleNotificationAsync({
    identifier: `${SNOOZE_ID_PREFIX}${cue.id}`,
    content: await buildContent(cue, places, behaviors),
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: Math.round(minutes * 60),
      channelId: REMINDER_CHANNEL_ID,
    },
  });
}

/** Replaces every scheduled clock-time reminder with the current set. */
export async function syncTimeReminders(cues: Cue[], places: SavedPlace[], behaviors: BehaviorEntry[]): Promise<void> {
  await setupReminderNotifications();
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter(request => request.identifier.startsWith(TIME_REMINDER_ID_PREFIX))
      .map(request => Notifications.cancelScheduledNotificationAsync(request.identifier)),
  );

  const schedules = getTimeReminderSchedules(cues);
  if (schedules.length === 0 || !(await hasNotificationPermission())) return;
  for (const schedule of schedules) {
    const cue = cues.find(item => item.id === schedule.cueId);
    if (!cue) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: schedule.identifier,
      content: await buildContent(cue, places, behaviors),
      trigger:
        schedule.weekday == null
          ? {
              type: Notifications.SchedulableTriggerInputTypes.DAILY,
              hour: schedule.hour,
              minute: schedule.minute,
              channelId: REMINDER_CHANNEL_ID,
            }
          : {
              type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
              weekday: schedule.weekday,
              hour: schedule.hour,
              minute: schedule.minute,
              channelId: REMINDER_CHANNEL_ID,
            },
    });
  }
}
