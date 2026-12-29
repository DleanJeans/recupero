import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { TimerNotification } from '../../modules/timer-notification';
import { useBehaviorStore } from '../store/behavior-store';
import { useSettingsStore } from '../store/settings-store';
import { useTimerStore } from '../store/timer-store';
import { startWakeIndexSync } from '../store/wake-bonus-store';
import { iconText } from './icon-utils';
import { canNotifyRankUp, type LevelUpEvent } from './level-up-utils';
import { hasNotificationPermission, REMINDER_CHANNEL_ID, setupReminderNotifications } from './reminder-notifications';
import {
  buildTimerLivePlan,
  getLiveTimer,
  getRankUpBody,
  getRankUpTitle,
  getTimerLiveLevels,
  getTimerRankUps,
  NOTIFICATION_LINK_HOST,
  RANK_UP_NOTIFICATION_KIND,
  type TimerLivePlan,
} from './timer-live-plan-utils';
import { getRankLevel } from './xp-utils';

const RANK_UP_ID_PREFIX = 'rank-up:';

let lastKey: string | null = null;
/** Ranks the last timer reached or will reach: its own alert covers them when the timer is then logged. */
let timerRankUps: { behaviorId: string; level: number; at: number }[] = [];
let rankUpQueue: Promise<unknown> = Promise.resolve();

function linkBase(): string {
  const scheme = Constants.expoConfig?.scheme;
  return `${(Array.isArray(scheme) ? scheme[0] : scheme) ?? 'exp+recupero'}://${NOTIFICATION_LINK_HOST}/`;
}

/** Stop was tapped on the notification while no JS ran: stop that timer at the moment of the tap. */
export function applyNotificationStop(): void {
  const raw = TimerNotification?.takeStopped();
  if (!raw) return;
  const { behaviorId, startedAt, stoppedAt } = JSON.parse(raw) as {
    behaviorId: string;
    startedAt: number;
    stoppedAt: number;
  };
  const matches = () => {
    const { lockedBehaviorId, startTimestamp, stopTimestamp } = useTimerStore.getState();
    return lockedBehaviorId === behaviorId && startTimestamp === startedAt && stopTimestamp == null;
  };
  // The notification can show a parked timer: bring it forward so it can be stopped and logged.
  if (!matches()) {
    const parked = useTimerStore.getState().parked.find(session => session.lockedBehaviorId === behaviorId);
    if (parked?.startTimestamp === startedAt) useTimerStore.getState().switchTo(behaviorId);
  }
  if (matches()) useTimerStore.getState().setStop(stoppedAt);
}

function getPlan(now: number): TimerLivePlan | undefined {
  const timer = getLiveTimer(useTimerStore.getState());
  const behavior = timer && useBehaviorStore.getState().behaviors.find(item => item.id === timer.behaviorId);
  if (!timer || !behavior) return undefined;
  startWakeIndexSync();
  const { dayCutoffHour } = useSettingsStore.getState();
  return buildTimerLivePlan(behavior, timer.startedAt, { now, dayCutoffHour, linkBase: linkBase() });
}

/** Older builds can't watch the bar while Recupero is closed, so plain alerts are scheduled for when ranks are due. */
async function scheduleRankUps(plan: TimerLivePlan | undefined, now: number): Promise<void> {
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    pending
      .filter(request => request.identifier.startsWith(RANK_UP_ID_PREFIX))
      .map(request => Notifications.cancelScheduledNotificationAsync(request.identifier)),
  );
  const rankUps = plan ? getTimerRankUps(plan, now) : [];
  if (!plan || rankUps.length === 0 || !(await hasNotificationPermission())) return;
  await setupReminderNotifications();
  for (const { at, level, fromXp, toXp } of rankUps) {
    await Notifications.scheduleNotificationAsync({
      identifier: `${RANK_UP_ID_PREFIX}${level}`,
      content: {
        title: getRankUpTitle(plan.name, level),
        body: getRankUpBody(fromXp, toXp, true),
        data: { kind: RANK_UP_NOTIFICATION_KIND, behaviorId: plan.behaviorId, fromXp, toXp },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(at),
        channelId: REMINDER_CHANNEL_ID,
      },
    });
  }
}

/**
 * Shows the running timer as a live notification with its level bar, or takes it away once nothing runs.
 * False on builds without the native module, which only get rank-up alerts.
 */
export function syncTimerNotification({ force = false } = {}): boolean {
  try {
    applyNotificationStop();
    const now = Date.now();
    const plan = getPlan(now);
    const key = plan ? JSON.stringify(plan) : '';
    if (force || key !== lastKey) {
      lastKey = key;
      if (plan) {
        const { behaviorId, startedAt } = plan;
        timerRankUps = getTimerRankUps(plan, startedAt).map(({ level, at }) => ({ behaviorId, level, at }));
      }
      if (!TimerNotification) {
        rankUpQueue = rankUpQueue
          .then(() => scheduleRankUps(plan, now))
          .catch(error => console.warn('Rank-up alert sync failed', error));
      } else if (plan) TimerNotification.start(key);
      else TimerNotification.stop();
    }
  } catch (error) {
    console.warn('Timer notification failed', error);
    return false;
  }
  return TimerNotification != null;
}

/** Ranks reached by logs saved while Recupero is closed. The dialog still plays on the next open. */
export async function presentRankUps(events: LevelUpEvent[]): Promise<void> {
  const { behaviors } = useBehaviorStore.getState();
  const now = Date.now();
  for (const { behaviorId, fromXp, toXp } of events) {
    const level = getRankLevel(toXp);
    if (timerRankUps.some(told => told.behaviorId === behaviorId && told.level === level && told.at <= now)) continue;
    const behavior = behaviors.find(item => item.id === behaviorId);
    if (!behavior || !canNotifyRankUp(behavior)) continue;
    if (!(await hasNotificationPermission())) return;
    const title = getRankUpTitle(behavior.name, level);
    const body = getRankUpBody(fromXp, toXp, false);
    if (TimerNotification) {
      TimerNotification.showRankUp(
        JSON.stringify({
          title,
          body,
          icon: iconText(behavior.icon) || undefined,
          fromXp,
          toXp,
          levels: getTimerLiveLevels(),
        }),
      );
      continue;
    }
    await setupReminderNotifications();
    await Notifications.scheduleNotificationAsync({
      content: { title, body, data: { kind: RANK_UP_NOTIFICATION_KIND, queued: true } },
      trigger: process.env.EXPO_OS === 'android' ? { channelId: REMINDER_CHANNEL_ID } : null,
    });
  }
}
