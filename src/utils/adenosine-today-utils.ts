import { type AdenosineSettings, type AdenosineSleep, fallAsleep, NAP_MAX_HOURS, riseAwake } from './adenosine-utils';
import { toDateString } from './date-utils';
import { mergeSleeps } from './wake-bonus-utils';

const MS_PER_HOUR = 3_600_000;

export interface AdenosineToday {
  /** When you first woke up today. */
  wokeAt: number;
  /** Built up since then, counted from 0. */
  hours: number;
  /** Naps and later sleeps since, oldest first. */
  sleeps: { from: number; to: number }[];
}

/**
 * Buildup of today alone: from 0 at the end of the day's first sleep longer than a nap (any sleep if there are only
 * naps). Later sleeps lower it and don't restart it. Up past the day cut-off is still the same day, until the next
 * such sleep. `sleeps` in any order, none past `now`.
 */
export function getTodayBuildup(
  sleeps: readonly AdenosineSleep[],
  settings: Pick<AdenosineSettings, 'model' | 'maxHours' | 'clearPerHour'>,
  dayCutoffHour: number,
  now: number,
): AdenosineToday | undefined {
  // A night with a short time awake in it is one sleep.
  const nights = mergeSleeps(sleeps);
  const long = nights.filter(sleep => sleep.end - sleep.start >= NAP_MAX_HOURS * MS_PER_HOUR);
  const candidates = long.length > 0 ? long : nights;
  const last = candidates[candidates.length - 1];
  if (!last) return undefined;
  const dayOf = (sleep: AdenosineSleep) => toDateString(new Date(sleep.end), dayCutoffHour);
  const wokeAt = (candidates.find(sleep => dayOf(sleep) === dayOf(last)) ?? last).end;

  const since = sleeps.filter(sleep => sleep.start >= wokeAt).sort((a, b) => a.start - b.start);
  let hours = 0;
  let cursor = wokeAt;
  for (const sleep of since) {
    hours = riseAwake(hours, (sleep.start - cursor) / MS_PER_HOUR, settings);
    hours = fallAsleep(hours, sleep.asleepHours, settings);
    cursor = sleep.end;
  }
  return {
    wokeAt,
    hours: riseAwake(hours, Math.max(0, now - cursor) / MS_PER_HOUR, settings),
    sleeps: since.map(sleep => ({ from: sleep.start, to: sleep.end })),
  };
}
