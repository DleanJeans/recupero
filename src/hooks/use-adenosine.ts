import { useEffect, useMemo, useState } from 'react';
import { useAdenosineStore } from '../store/adenosine-store';
import { useBehaviorStore } from '../store/behavior-store';
import { useNeedsStore } from '../store/needs-store';
import { useTimerStore } from '../store/timer-store';
import {
  ADENOSINE_LOOKBACK_MS,
  type AdenosineState,
  getAdenosineSleeps,
  simulateAdenosine,
} from '../utils/adenosine-utils';
import { withTimerLogs } from '../utils/need-utils';
import { getRunningTimers } from './use-need-levels';

const TICK_MS = 60_000;

/** Adenosine buildup now and over the last week, from the sleeps that refill Brain Energy. Refreshed each minute. */
export function useAdenosine(): AdenosineState & { now: number } {
  const behaviors = useBehaviorStore(state => state.behaviors);
  const energy = useNeedsStore(state => state.needs.energy);
  const maxHours = useAdenosineStore(state => state.maxHours);
  const clearPerHour = useAdenosineStore(state => state.clearPerHour);
  const countNaps = useAdenosineStore(state => state.countNaps);
  const useAsleepTime = useAdenosineStore(state => state.useAsleepTime);
  const timerBehaviorId = useTimerStore(state => state.lockedBehaviorId);
  const timerStart = useTimerStore(state => state.startTimestamp);
  const timerStop = useTimerStore(state => state.stopTimestamp);
  const parkedTimers = useTimerStore(state => state.parked);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setTick(value => value + 1), TICK_MS);
    return () => clearInterval(interval);
  }, []);

  return useMemo(() => {
    const now = Date.now();
    // A running sleep timer clears buildup as it runs, like a saved sleep log.
    const timers = getRunningTimers(timerBehaviorId, timerStart, timerStop, parkedTimers, now);
    const sleeps = getAdenosineSleeps(
      withTimerLogs(behaviors, timers),
      energy,
      now - ADENOSINE_LOOKBACK_MS,
      useAsleepTime,
    );
    return { ...simulateAdenosine(sleeps, { maxHours, clearPerHour, countNaps }, now), now };
    // tick re-reads the clock each minute.
  }, [
    behaviors,
    energy,
    maxHours,
    clearPerHour,
    countNaps,
    useAsleepTime,
    timerBehaviorId,
    timerStart,
    timerStop,
    parkedTimers,
    tick,
  ]);
}
