import { type AdenosineSettings, type AdenosineSleep, NAP_MAX_HOURS, riseAwake } from './adenosine-utils';
import { movingAverageTrend, type TrendPoint, valueAt } from './chart-utils';

const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 24 * MS_PER_HOUR;
/** Spacing of the points from now to bedtime, close enough for the curve to bend. */
const TONIGHT_STEP_MS = MS_PER_HOUR / 2;
/** Sleeps with no more than this between them are one night. */
const NIGHT_BREAK_MAX_MS = 3 * MS_PER_HOUR;
/** The least of the graph a replay redraws: on a long look-back one night is thinner than the line itself. */
export const MIN_REPLAY_SHARE = 0.05;

type GraphSleep = Pick<AdenosineSleep, 'start' | 'end' | 'synced'>;

/** When you went to bed last night: the latest sleep longer than a nap (any sleep if there are only naps), with the
 *  parts before a short time awake. `sleeps` newest first. */
export function getLastNightStart(sleeps: readonly GraphSleep[]): number | undefined {
  if (sleeps.length === 0) return undefined;
  const main = sleeps.findIndex(sleep => sleep.end - sleep.start >= NAP_MAX_HOURS * MS_PER_HOUR);
  let index = Math.max(0, main);
  while (index + 1 < sleeps.length && sleeps[index].start - sleeps[index + 1].end <= NIGHT_BREAK_MAX_MS) index++;
  return sleeps[index].start;
}

/** End of the newest sleep that came from a sync. */
export function getNewestSyncedEnd(sleeps: readonly GraphSleep[]): number | undefined {
  const ends = sleeps.filter(sleep => sleep.synced).map(sleep => sleep.end);
  return ends.length > 0 ? Math.max(...ends) : undefined;
}

/**
 * Where the lines start moving for sleep synced since the graph last played: the oldest sleep that ended after
 * `seenEnd`. Undefined when nothing is new. With no `seenEnd` (never played here) it's last night.
 */
export function getNewSleepStart(sleeps: readonly GraphSleep[], seenEnd: number | undefined): number | undefined {
  const newest = getNewestSyncedEnd(sleeps);
  if (newest == null) return undefined;
  if (seenEnd == null) return getLastNightStart(sleeps);
  const fresh = sleeps.filter(sleep => sleep.synced && sleep.end > seenEnd);
  return fresh.length > 0 ? Math.min(...fresh.map(sleep => sleep.start)) : undefined;
}

/** Share of the graph's width (0 to 1) that stays still when the lines draw from `from` to its right end. */
export function getReplayShare(from: number, start: number, end: number): number {
  if (end <= start) return 0;
  return Math.min(1 - MIN_REPLAY_SHARE, Math.max(0, (from - start) / (end - start)));
}

/**
 * Both graph lines carried on from now to bedtime at `until`, if you stay up until then. `line` and `trend` end now.
 * The trend starts where it is now and eases into what it would be with the hours until bedtime counted.
 */
export function getTonightLines(
  line: readonly TrendPoint[],
  trend: readonly TrendPoint[],
  until: number,
  settings: Pick<AdenosineSettings, 'model' | 'maxHours' | 'clearPerHour'>,
): { line: TrendPoint[]; trend: TrendPoint[] } {
  const now = line[line.length - 1];
  const trendNow = trend[trend.length - 1];
  if (!now || !trendNow || until <= now.x) return { line: [], trend: [] };
  const count = Math.ceil((until - now.x) / TONIGHT_STEP_MS);
  const ahead = Array.from({ length: count + 1 }, (_, i) => {
    const x = now.x + ((until - now.x) * i) / count;
    return { x, y: riseAwake(now.y, (x - now.x) / MS_PER_HOUR, settings) };
  });
  const whole = movingAverageTrend([...line, ...ahead.slice(1)], MS_PER_DAY);
  const offset = trendNow.y - valueAt(whole, now.x);
  return {
    line: ahead,
    trend: ahead.map(({ x }, i) => ({ x, y: valueAt(whole, x) + offset * (1 - i / count) })),
  };
}
