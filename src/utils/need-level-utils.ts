import type { TimerSession } from '../store/timer-store';
import type { BehaviorEntry, Category } from '../types/behavior';
import type { NeedCheckIn, NeedConfig, NeedId, NeedMetadataSource, NeedPause } from '../types/need';
import { getActiveNeedPause, getNeedPausedRanges } from './need-pause-utils';
import {
  getBehaviorRefill,
  getDecayPerHour,
  getNeedEvents,
  getNeedLookbackStart,
  getNeedMetadataSource,
  getSourceForBehavior,
  getTimerFullInMs,
  NEED_IDS,
  type NeedState,
  type RunningTimerSpan,
  simulateNeed,
  withTimerLogs,
} from './need-utils';
import { getTidinessNeedOverride } from './tidiness-utils';

export function isRunning(session: TimerSession): boolean {
  return session.startTimestamp != null && session.stopTimestamp == null;
}

/** Every timer that has started: the open one and the parked ones. A stopped one counts up to its stop time. */
export function getRunningTimers(
  behaviorId: string | undefined,
  start: number | undefined,
  stop: number | undefined,
  parked: TimerSession[],
  now: number,
): RunningTimerSpan[] {
  const timers: RunningTimerSpan[] = [];
  if (behaviorId != null && start != null) timers.push({ behaviorId, start, end: stop ?? now });
  for (const session of parked) {
    if (session.startTimestamp != null) {
      timers.push({
        behaviorId: session.lockedBehaviorId,
        start: session.startTimestamp,
        end: session.stopTimestamp ?? now,
      });
    }
  }
  return timers;
}

export interface NeedSnapshot extends NeedState {
  id: NeedId;
  config: NeedConfig;
  source?: NeedMetadataSource;
  /** Set while a running timer fills this need by duration: time left until it is full. */
  timerFullInMs?: number;
  /** Names of the running timers that fill this need by duration. */
  timerBehaviorNames?: string[];
  /** Set while the need is paused: its level stands still. */
  pause?: NeedPause;
}

export interface NeedLevelInput {
  behaviors: BehaviorEntry[];
  categories: Category[];
  configs: Record<NeedId, NeedConfig>;
  checkIns: NeedCheckIn[];
  timerBehaviorId: string | undefined;
  timerStart: number | undefined;
  timerStop: number | undefined;
  parkedTimers: TimerSession[];
  tidySpots: Parameters<typeof getTidinessNeedOverride>[0];
  tidyMarks: Parameters<typeof getTidinessNeedOverride>[1];
}

/** Level of every enabled need at `now`, in need order. */
export function computeNeedSnapshots(
  {
    behaviors,
    categories,
    configs,
    checkIns,
    timerBehaviorId,
    timerStart,
    timerStop,
    parkedTimers,
    tidySpots,
    tidyMarks,
  }: NeedLevelInput,
  now: number,
): NeedSnapshot[] {
  const timers = getRunningTimers(timerBehaviorId, timerStart, timerStop, parkedTimers, now);
  const logged = withTimerLogs(behaviors, timers);
  const tidiness = getTidinessNeedOverride(tidySpots, tidyMarks, behaviors, now, getNeedPausedRanges(configs.tidiness));
  return NEED_IDS.filter(id => configs[id].enabled).map(id => {
    const pause = getActiveNeedPause(configs[id], now);
    if (id === 'tidiness' && tidiness) {
      const config = { ...configs[id], emptyHours: tidiness.emptyHours ?? configs[id].emptyHours };
      const anchor = tidiness.level == null ? undefined : { ts: now, level: tidiness.level };
      return {
        id,
        config,
        level: tidiness.level,
        anchor,
        lastRefillAt: tidiness.lastRefillAt,
        lastRefillBehaviorId: tidiness.lastRefillBehaviorId,
        pause,
      } as NeedSnapshot;
    }
    const config = configs[id];
    const source = getNeedMetadataSource(id, config, categories);
    const events = getNeedEvents(id, config, logged, checkIns, source, getNeedLookbackStart(config, now));
    const state = simulateNeed(events, getDecayPerHour(config), now, getNeedPausedRanges(config));
    const filling = timers
      .filter(timer => timer.end >= now)
      .flatMap(timer => {
        const behavior = behaviors.find(candidate => candidate.id === timer.behaviorId);
        const refill = behavior
          ? getBehaviorRefill(config, behavior, getSourceForBehavior(source, behavior))
          : undefined;
        return behavior && refill?.mode === 'duration' ? [{ name: behavior.name, refill }] : [];
      });
    const timerFullInMs = getTimerFullInMs(
      state.level,
      filling.map(item => item.refill),
    );
    const timerBehaviorNames = timerFullInMs == null ? undefined : filling.map(item => item.name);
    return { id, config, source, timerFullInMs, timerBehaviorNames, pause, ...state };
  });
}
