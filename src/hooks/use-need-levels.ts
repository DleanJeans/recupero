import { useEffect, useMemo, useState } from 'react';
import { useBehaviorStore } from '../store/behavior-store';
import { useNeedsStore } from '../store/needs-store';
import { useTidinessStore } from '../store/tidiness-store';
import { useTimerStore } from '../store/timer-store';
import { computeNeedSnapshots, isRunning, type NeedSnapshot } from '../utils/need-level-utils';

export { getRunningTimers, isRunning, type NeedSnapshot } from '../utils/need-level-utils';

const TICK_MS = 60_000;
/** Faster refresh while a timer runs, so the refilling need visibly climbs. */
const TIMER_TICK_MS = 5_000;

/** Current level of every enabled need, refreshed each minute. */
export function useNeedLevels(): { needs: NeedSnapshot[]; now: number } {
  const behaviors = useBehaviorStore(state => state.behaviors);
  const categories = useBehaviorStore(state => state.categories);
  const configs = useNeedsStore(state => state.needs);
  const needOrder = useNeedsStore(state => state.needOrder);
  const sortMode = useNeedsStore(state => state.needSortMode);
  const emojiOverrides = useNeedsStore(state => state.emojiOverrides);
  const checkIns = useNeedsStore(state => state.checkIns);
  const timerBehaviorId = useTimerStore(state => state.lockedBehaviorId);
  const timerStart = useTimerStore(state => state.startTimestamp);
  const timerStop = useTimerStore(state => state.stopTimestamp);
  const parkedTimers = useTimerStore(state => state.parked);
  const tidySpots = useTidinessStore(state => state.spots);
  const tidyMarks = useTidinessStore(state => state.marks);
  const timerRunning =
    (timerBehaviorId != null && timerStart != null && timerStop == null) || parkedTimers.some(isRunning);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setTick(value => value + 1), timerRunning ? TIMER_TICK_MS : TICK_MS);
    return () => clearInterval(interval);
  }, [timerRunning]);

  // `now` is read fresh whenever the data changes, so a check-in or log made a moment ago
  // (timestamped after the last tick) shows straight away instead of after the next tick.
  return useMemo(() => {
    const now = Date.now();
    const needs = computeNeedSnapshots(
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
      },
      now,
    );
    if (sortMode === 'level') needs.sort((a, b) => (a.level ?? Infinity) - (b.level ?? Infinity));
    return { needs, now };
    // tick re-reads the clock each minute.
  }, [
    behaviors,
    categories,
    checkIns,
    configs,
    needOrder,
    sortMode,
    emojiOverrides,
    tick,
    timerBehaviorId,
    timerStart,
    timerStop,
    parkedTimers,
    tidySpots,
    tidyMarks,
  ]);
}
