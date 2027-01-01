import type { BehaviorEntry, Category } from '../types/behavior';
import { isCooldownActive } from './cooldown-utils';
import { resolveBehaviorMuscles } from './muscle-utils';
import { getBehaviorRestSeconds } from './rest-timer-utils';
import type { WakeAnchor } from './wake-bonus-utils';

/** "Cooldown reached" alerts: what to say and when. Scheduling itself is in cooldown-notifications.ts. */
export const COOLDOWN_NOTIFICATION_KIND = 'cooldown';
export const COOLDOWN_TIMER_ACTION_ID = 'cooldown-timer';
export const COOLDOWN_LOG_ACTION_ID = 'cooldown-log';
export const COOLDOWN_LATER_ACTION_ID = 'cooldown-later';
/** Ids of alerts planned from the behaviors; each sync replaces them. */
export const COOLDOWN_ID_PREFIX = 'cooldown:';
/** Android allows a limited number of pending alarms, so only the soonest ones are scheduled. */
export const MAX_COOLDOWN_ALERTS = 40;

const MS_PER_MINUTE = 60_000;
const DAY_MINUTES = 24 * 60;
/** Nights looked at to work out when you usually sleep, and how few are too few to tell. */
const SLEEP_NIGHTS = 14;
const MIN_SLEEP_NIGHTS = 3;

export interface CooldownNotificationData {
  kind: typeof COOLDOWN_NOTIFICATION_KIND;
  behaviorIds: string[];
  [key: string]: unknown;
}

export function isCooldownNotificationData(data: unknown): data is CooldownNotificationData {
  if (data == null || typeof data !== 'object') return false;
  const { kind, behaviorIds } = data as { kind?: unknown; behaviorIds?: unknown };
  return kind === COOLDOWN_NOTIFICATION_KIND && Array.isArray(behaviorIds);
}

/** On for a rest and off for a limit until the behavior says otherwise: a limit's end shouldn't tempt you by default. */
export function getCooldownNotifyDefault(type: BehaviorEntry['cooldownType']): boolean {
  return type !== 'limit';
}

export function isCooldownNotifyOn(behavior: BehaviorEntry): boolean {
  return behavior.cooldownNotify ?? getCooldownNotifyDefault(behavior.cooldownType);
}

/** Minutes of the day (0-1439) you usually fall asleep and wake up. */
export interface UsualSleep {
  start: number;
  end: number;
}

function minuteOfDay(ts: number): number {
  const date = new Date(ts);
  return date.getHours() * 60 + date.getMinutes();
}

/** Average clock time, going around midnight the short way (23:00 and 01:00 make 00:00). */
function averageClock(minutes: number[]): number {
  let x = 0;
  let y = 0;
  for (const minute of minutes) {
    const angle = (minute / DAY_MINUTES) * 2 * Math.PI;
    x += Math.cos(angle);
    y += Math.sin(angle);
  }
  const average = Math.round((Math.atan2(y, x) / (2 * Math.PI)) * DAY_MINUTES);
  return (average + DAY_MINUTES) % DAY_MINUTES;
}

/** Usual sleep hours from the last two weeks of nights. Undefined with too few sleep logs. */
export function getUsualSleep(
  anchors: readonly Pick<WakeAnchor, 'kind' | 'start' | 'end'>[],
  now: number,
): UsualSleep | undefined {
  const since = now - SLEEP_NIGHTS * DAY_MINUTES * MS_PER_MINUTE;
  const nights = anchors.filter(anchor => anchor.kind === 'sleep' && anchor.end >= since && anchor.end <= now);
  if (nights.length < MIN_SLEEP_NIGHTS) return undefined;
  return {
    start: averageClock(nights.map(night => minuteOfDay(night.start))),
    end: averageClock(nights.map(night => minuteOfDay(night.end))),
  };
}

/** When to tell about something that happens at `ts`: right then, or at the usual wake-up time if you'd be asleep. */
export function getAwakeTime(ts: number, sleep: UsualSleep | undefined): number {
  if (!sleep || sleep.start === sleep.end) return ts;
  const minute = minuteOfDay(ts);
  const asleep =
    sleep.start < sleep.end ? minute >= sleep.start && minute < sleep.end : minute >= sleep.start || minute < sleep.end;
  if (!asleep) return ts;
  const wake = new Date(ts);
  if (minute >= sleep.end) wake.setDate(wake.getDate() + 1);
  wake.setHours(Math.floor(sleep.end / 60), sleep.end % 60, 0, 0);
  return wake.getTime();
}

/** "2 days", "12 hours", "90 min". */
export function formatCooldownLength(minutes: number): string {
  const units: [number, string][] = [
    [7 * DAY_MINUTES, 'week'],
    [DAY_MINUTES, 'day'],
    [60, 'hour'],
  ];
  for (const [size, name] of units) {
    if (minutes >= size && minutes % size === 0) {
      const count = minutes / size;
      return `${count} ${name}${count === 1 ? '' : 's'}`;
    }
  }
  return `${minutes} min`;
}

export interface CooldownAlert {
  id: string;
  at: number;
  title: string;
  body: string;
  data: CooldownNotificationData;
  /** Start timer, Log and Later: only for one rest, never for a limit. */
  actions: boolean;
}

/** A workout trains muscles or has a rest timer between sets: only there does "rest" make sense. */
export function isWorkoutBehavior(behavior: BehaviorEntry, categories: readonly Category[]): boolean {
  return (
    resolveBehaviorMuscles(behavior, categories).length > 0 || getBehaviorRestSeconds(behavior, categories) != null
  );
}

export function getCooldownAlertContent(
  behavior: BehaviorEntry,
  categories: readonly Category[] = [],
): Pick<CooldownAlert, 'title' | 'body' | 'actions'> {
  const length = formatCooldownLength(behavior.cooldownMinutes);
  if (behavior.cooldownType === 'limit') {
    return { title: `${behavior.name} limit is over`, body: `You held off for ${length}`, actions: false };
  }
  if (isWorkoutBehavior(behavior, categories)) {
    return { title: `Recovered and ready for ${behavior.name}`, body: `${length} of rest done`, actions: true };
  }
  const body = behavior.xpEnabled ? 'Log it again for XP' : 'Log it again';
  return { title: `${behavior.name} is off cooldown`, body, actions: true };
}

interface PlanOptions {
  now: number;
  sleep?: UsualSleep;
  hidePrivate?: boolean;
  /** Behaviors with a timer running: you're already doing them. */
  runningIds?: ReadonlySet<string>;
  /** Tells workouts apart, for their wording. */
  categories?: readonly Category[];
  /** The app is on screen, so whatever already ended has been seen. */
  active?: boolean;
  formatTime: (ts: number) => string;
}

/** Every alert to have scheduled now, soonest first. Cooldowns ending in one night share an alert at wake-up time. */
export function planCooldownAlerts(
  behaviors: readonly BehaviorEntry[],
  { now, sleep, hidePrivate = false, runningIds, categories = [], active = true, formatTime }: PlanOptions,
): CooldownAlert[] {
  const slots = new Map<
    string,
    { at: number; asleep: boolean; items: { behavior: BehaviorEntry; endsAt: number }[] }
  >();
  for (const behavior of behaviors) {
    if (behavior.archivedAt != null || behavior.lastTimestamp == null) continue;
    if (!isCooldownActive(behavior) || !isCooldownNotifyOn(behavior)) continue;
    if ((hidePrivate && behavior.private) || runningIds?.has(behavior.id)) continue;
    const endsAt = behavior.lastTimestamp + behavior.cooldownMinutes * MS_PER_MINUTE;
    const at = getAwakeTime(endsAt, sleep);
    if (at <= now || (active && endsAt <= now)) continue;
    const asleep = at !== endsAt;
    const key = asleep ? `wake-${at}` : behavior.id;
    const slot = slots.get(key) ?? { at, asleep, items: [] };
    slot.items.push({ behavior, endsAt });
    slots.set(key, slot);
  }
  return [...slots.entries()]
    .sort((a, b) => a[1].at - b[1].at)
    .slice(0, MAX_COOLDOWN_ALERTS)
    .map(([key, { at, items }]) => {
      items.sort((a, b) => a.endsAt - b.endsAt);
      const data: CooldownNotificationData = {
        kind: COOLDOWN_NOTIFICATION_KIND,
        behaviorIds: items.map(item => item.behavior.id),
      };
      const id = `${COOLDOWN_ID_PREFIX}${key}`;
      if (items.length === 1) return { id, at, data, ...getCooldownAlertContent(items[0].behavior, categories) };
      const lines = items.map(
        ({ behavior, endsAt }) =>
          `${behavior.name} · ${behavior.cooldownType === 'limit' ? 'limit over' : 'ready'} ${formatTime(endsAt)}`,
      );
      return {
        id,
        at,
        data,
        title: `${items.length} cooled down while you slept`,
        body: lines.join('\n'),
        actions: false,
      };
    });
}
