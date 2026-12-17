import type { BehaviorEntry, Category, CategoryRestTimer, LogEntry } from '../types/behavior';
import { getDayStartTimestamp, toDateString } from './date-utils';

export const DEFAULT_REST_SECONDS = 90;
/** How much −15 / +15 change the rest by. */
export const REST_STEP_SECONDS = 15;
/** How long the pill stays green ("Go") after the rest ends, before it counts up in amber. */
export const REST_GO_MS = 3000;
/** How long the pill keeps counting up after the rest ends, before it goes away. */
export const REST_OVER_MAX_MS = 10 * 60 * 1000;
/** A log only starts a rest when it ended this recently (so back-dated logs and synced old logs don't). */
export const REST_TRIGGER_WINDOW_MS = 2 * 60 * 1000;

export interface RestSession {
  behaviorId: string;
  startedAt: number;
  endsAt: number;
  /** Length of the countdown in seconds, after −15 / +15. */
  totalSec: number;
  alert?: CategoryRestTimer['alert'];
}

export type RestPhase = 'rest' | 'go' | 'over' | 'done';

/** The behaviour's rest length in seconds: its own, else its category's. Undefined when the rest timer is off,
 *  which it always is unless the behaviour's category turns it on (DJ, 2026-12-15). */
export function getBehaviorRestSeconds(
  behavior: Pick<BehaviorEntry, 'restTimer' | 'categoryId'>,
  categories: readonly Category[],
): number | undefined {
  const categorySeconds = getCategory(behavior.categoryId, categories)?.restTimer?.seconds;
  if (!categorySeconds || behavior.restTimer === false) return undefined;
  return behavior.restTimer ? behavior.restTimer.seconds : categorySeconds;
}

export function getBehaviorRestAlert(
  behavior: Pick<BehaviorEntry, 'categoryId'>,
  categories: readonly Category[],
): CategoryRestTimer['alert'] {
  return getCategory(behavior.categoryId, categories)?.restTimer?.alert;
}

function getCategory(categoryId: string | undefined, categories: readonly Category[]) {
  return categoryId ? categories.find(c => c.id === categoryId) : undefined;
}

/** 90 → "1:30". Negative values (over time) are shown without a sign. */
export function formatRestClock(seconds: number): string {
  const total = Math.max(0, Math.round(Math.abs(seconds)));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function getRestPhase(session: Pick<RestSession, 'endsAt'> | undefined, now: number): RestPhase {
  if (!session) return 'done';
  if (now < session.endsAt) return 'rest';
  if (now < session.endsAt + REST_GO_MS) return 'go';
  if (now < session.endsAt + REST_OVER_MAX_MS) return 'over';
  return 'done';
}

/** Seconds rested between the rest's start and a new log, or undefined when no rest is showing any more. */
export function getRestTakenSec(session: RestSession | undefined, logAt: number): number | undefined {
  if (!session || logAt < session.startedAt) return undefined;
  if (logAt >= session.endsAt + REST_OVER_MAX_MS) return undefined;
  return Math.round((logAt - session.startedAt) / 1000);
}

/** The countdown moved by `deltaSec` (−15 / +15). It never ends before now + 1 s; +15 after the end restarts it from now. */
export function adjustRestSession(session: RestSession, deltaSec: number, now: number): RestSession {
  const base = Math.max(session.endsAt, now);
  const endsAt = Math.max(now + 1000, base + deltaSec * 1000);
  return { ...session, endsAt, totalSec: Math.max(1, Math.round((endsAt - session.startedAt) / 1000)) };
}

export interface RestTrigger {
  behaviorId: string;
  logId: string;
  /** When the log ended: the rest counts from here. */
  at: number;
  seconds: number;
}

/** The rest counts from the log's own time (`trigger.at`), not from the moment Log was pressed. */
export function buildRestSession(trigger: RestTrigger, alert: RestSession['alert']): RestSession {
  return {
    behaviorId: trigger.behaviorId,
    startedAt: trigger.at,
    endsAt: trigger.at + trigger.seconds * 1000,
    totalSec: trigger.seconds,
    alert,
  };
}

function isManualRecentLog(log: LogEntry, now: number): boolean {
  if (log.source || log.batchBehaviorId || log.externalId) return false;
  const end = log.endTimestamp ?? log.timestamp;
  return end <= now + 60_000 && now - end <= REST_TRIGGER_WINDOW_MS;
}

/**
 * The log that should start a rest, out of the logs that appeared between two versions of the behaviours:
 * a hand-made log of a behaviour with the rest timer on, ending about now. Logs saved together (a Stack or a
 * Checklist) start one rest with the longest length.
 */
export function findRestTrigger(
  previous: readonly BehaviorEntry[],
  next: readonly BehaviorEntry[],
  categories: readonly Category[],
  now: number,
): RestTrigger | undefined {
  const before = new Map(previous.map(b => [b.id, b]));
  let best: RestTrigger | undefined;
  for (const behavior of next) {
    const old = before.get(behavior.id);
    if (!old || old.logs === behavior.logs || behavior.logs.length <= old.logs.length) continue;
    const seconds = getBehaviorRestSeconds(behavior, categories);
    if (!seconds) continue;
    const oldIds = new Set(old.logs.map(log => log.id));
    for (const log of behavior.logs) {
      if (oldIds.has(log.id) || !isManualRecentLog(log, now)) continue;
      const at = Math.min(now, log.endTimestamp ?? log.timestamp);
      if (!best || seconds > best.seconds || (seconds === best.seconds && at > best.at)) {
        best = { behaviorId: behavior.id, logId: log.id, at, seconds };
      }
    }
  }
  return best;
}

/** The number of the next set: today's logs of the behaviour + 1. */
export function getNextSetNumber(logs: readonly LogEntry[], now: number, dayCutoffHour: number): number {
  const dayStart = getDayStartTimestamp(toDateString(new Date(now), dayCutoffHour), dayCutoffHour);
  return logs.filter(log => log.timestamp >= dayStart && log.timestamp <= now + 60_000).length + 1;
}

export type BehaviorRestMode = 'inherit' | 'own' | 'off';

/** How a behaviour's rest timer setting reads on its form, given its category's length (undefined = category off). */
export function getBehaviorRestMode(
  value: BehaviorEntry['restTimer'],
  categorySeconds: number | undefined,
): BehaviorRestMode {
  if (!categorySeconds || value === false) return 'off';
  return value ? 'own' : 'inherit';
}

export const MIN_REST_SECONDS = 5;
export const MAX_REST_SECONDS = 60 * 60;

/** 195 → { minutes: '3', seconds: '15' } for the two boxes of the rest length input. */
export function splitRestSeconds(totalSeconds: number): { minutes: string; seconds: string } {
  const total = Math.max(0, Math.round(totalSeconds));
  return { minutes: String(Math.floor(total / 60)), seconds: String(total % 60) };
}

/** The typed minutes and seconds as one length, kept between 5 s and 60 min. Undefined while nothing is typed. */
export function parseRestInput(minutesText: string, secondsText: string): number | undefined {
  const minutes = minutesText.trim() === '' ? 0 : Number(minutesText);
  const seconds = secondsText.trim() === '' ? 0 : Number(secondsText);
  if (!Number.isFinite(minutes) || !Number.isFinite(seconds) || minutes < 0 || seconds < 0) return undefined;
  if (minutesText.trim() === '' && secondsText.trim() === '') return undefined;
  const total = Math.round(minutes * 60 + seconds);
  return Math.min(MAX_REST_SECONDS, Math.max(MIN_REST_SECONDS, total));
}
