import * as Notifications from 'expo-notifications';
import type { UpNextItem } from '../store/up-next-store';
import type { BehaviorEntry } from '../types/behavior';
import { hasNotificationPermission, REMINDER_CHANNEL_ID, setupReminderNotifications } from './reminder-notifications';

const UP_NEXT_KIND = 'up-next';
const ID_PREFIX = 'up-next:';

export function isUpNextNotificationData(data: unknown): data is { kind: string; behaviorId: string } {
  const value = data as { kind?: unknown; behaviorId?: unknown } | null | undefined;
  return value?.kind === UP_NEXT_KIND && typeof value.behaviorId === 'string';
}

let queue: Promise<void> = Promise.resolve();

/** Schedules a notification for each queued behaviour that isn't up yet, and cancels those of removed ones. */
export function syncUpNextNotifications(
  items: ReadonlyArray<UpNextItem>,
  behaviors: ReadonlyArray<BehaviorEntry>,
): Promise<void> {
  queue = queue
    .then(async () => {
      const scheduled = (await Notifications.getAllScheduledNotificationsAsync())
        .map(request => request.identifier)
        .filter(id => id.startsWith(ID_PREFIX));
      const wanted = items.filter(item => item.readyAt > Date.now() + 1000);
      const wantedIds = new Set(wanted.map(item => `${ID_PREFIX}${item.id}`));
      await Promise.all(
        scheduled.filter(id => !wantedIds.has(id)).map(id => Notifications.cancelScheduledNotificationAsync(id)),
      );
      const missing = wanted.filter(item => !scheduled.includes(`${ID_PREFIX}${item.id}`));
      if (missing.length === 0 || !(await hasNotificationPermission())) return;
      await setupReminderNotifications();
      for (const item of missing) {
        const behavior = behaviors.find(candidate => candidate.id === item.behaviorId);
        const after = behaviors.find(candidate => candidate.id === item.afterBehaviorId);
        if (!behavior) continue;
        await Notifications.scheduleNotificationAsync({
          identifier: `${ID_PREFIX}${item.id}`,
          content: {
            title: `Up next: ${behavior.name}`,
            body: after ? `After ${after.name}. Tap to log it.` : 'Tap to log it.',
            data: { kind: UP_NEXT_KIND, behaviorId: behavior.id },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: Math.max(1, Math.round((item.readyAt - Date.now()) / 1000)),
            channelId: REMINDER_CHANNEL_ID,
          },
        });
      }
    })
    .catch(error => console.warn('Up next notifications failed', error));
  return queue;
}
