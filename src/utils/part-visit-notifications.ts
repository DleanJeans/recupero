import * as Notifications from 'expo-notifications';
import { PART_VISIT_ID_PREFIX, PART_VISIT_KIND, type PartVisitPlan } from './part-visit-utils';
import { hasNotificationPermission, REMINDER_CHANNEL_ID, setupReminderNotifications } from './reminder-notifications';

/** Replaces every scheduled "visit it again" reminder. It never names the part: a lock screen is for anyone to read. */
export async function syncPartVisits(plans: readonly PartVisitPlan[]): Promise<void> {
  await setupReminderNotifications();
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter(request => request.identifier.startsWith(PART_VISIT_ID_PREFIX))
      .map(request => Notifications.cancelScheduledNotificationAsync(request.identifier)),
  );
  if (plans.length === 0 || !(await hasNotificationPermission())) return;
  for (const { identifier, partId, at } of plans) {
    await Notifications.scheduleNotificationAsync({
      identifier,
      content: {
        title: 'Five quiet minutes?',
        body: 'You wanted to come back to someone on your map.',
        data: { kind: PART_VISIT_KIND, partId },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(at),
        channelId: REMINDER_CHANNEL_ID,
      },
    });
  }
}
