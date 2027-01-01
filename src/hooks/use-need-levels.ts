import { useSyncExternalStore } from 'react';
import { useBehaviorStore } from '../store/behavior-store';
import { useCuesStore } from '../store/cues-store';
import { useNeedsStore } from '../store/needs-store';
import { usePeopleStore } from '../store/people-store';
import { useSunlightStore } from '../store/sunlight-store';
import { useTidinessStore } from '../store/tidiness-store';
import { useTimerStore } from '../store/timer-store';
import { readHomeStayInput } from '../utils/home-stay-source';
import { readHomeStays } from '../utils/home-stay-utils';
import { computeNeedSnapshots, isRunning, type NeedSnapshot } from '../utils/need-level-utils';
import { createSharedSnapshotSource } from '../utils/shared-snapshot-source';

export { getRunningTimers, isRunning, type NeedSnapshot } from '../utils/need-level-utils';

const TICK_MS = 60_000;
/** Faster refresh while a timer runs, so the refilling need visibly climbs. */
const TIMER_TICK_MS = 5_000;

export type NeedLevels = { needs: NeedSnapshot[]; now: number };

function readInput() {
  const { behaviors, categories } = useBehaviorStore.getState();
  const { needs: configs, needOrder, needSortMode, emojiOverrides, checkIns } = useNeedsStore.getState();
  const { lockedBehaviorId, startTimestamp, stopTimestamp, parked } = useTimerStore.getState();
  const { spots, marks } = useTidinessStore.getState();
  return [
    behaviors,
    categories,
    configs,
    checkIns,
    lockedBehaviorId,
    startTimestamp,
    stopTimestamp,
    parked,
    spots,
    marks,
    needSortMode,
    // Not read below, but a change gives readers a new value (order and emojis show in the needs panel).
    needOrder,
    emojiOverrides,
    // Time at people's homes is read where it's worked out
    ...readHomeStayInput(),
  ] as const;
}

type Input = ReturnType<typeof readInput>;

function timerRunning(input: Input): boolean {
  const [, , , , timerBehaviorId, timerStart, timerStop, parked] = input;
  return (timerBehaviorId != null && timerStart != null && timerStop == null) || parked.some(isRunning);
}

/** One copy of the need levels for the whole app: one clock, worked out once per change instead of once per reader. */
const needLevelsSource = createSharedSnapshotSource<Input, NeedLevels>({
  readInput,
  compute: (input, now) => {
    const [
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
      sortMode,
    ] = input;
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
        homeStays: readHomeStays(now),
      },
      now,
    );
    if (sortMode === 'level') needs.sort((a, b) => (a.level ?? Infinity) - (b.level ?? Infinity));
    return { needs, now };
  },
  subscribeInputs: onChange => {
    const unsubscribers = [
      useBehaviorStore.subscribe(onChange),
      useNeedsStore.subscribe(onChange),
      useTimerStore.subscribe(onChange),
      useTidinessStore.subscribe(onChange),
      usePeopleStore.subscribe(onChange),
      useCuesStore.subscribe(onChange),
      useSunlightStore.subscribe(onChange),
    ];
    return () => {
      for (const unsubscribe of unsubscribers) unsubscribe();
    };
  },
  tickMs: input => (timerRunning(input) ? TIMER_TICK_MS : TICK_MS),
});

const NO_LEVELS: NeedLevels = { needs: [], now: 0 };
const subscribeNothing = () => () => {};
const getNoLevels = () => NO_LEVELS;

/**
 * Current level of every enabled need, refreshed each minute (every 5 s while a timer runs). Every reader shares one
 * copy. `active: false` reads nothing and never redraws (for hooks that are off, e.g. the phone overlay on web).
 */
export function useNeedLevels(active = true): NeedLevels {
  return useSyncExternalStore(
    active ? needLevelsSource.subscribe : subscribeNothing,
    active ? needLevelsSource.getSnapshot : getNoLevels,
  );
}
