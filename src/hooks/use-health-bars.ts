import { useSyncExternalStore } from 'react';
import { useBehaviorStore } from '../store/behavior-store';
import { useCravingsStore } from '../store/cravings-store';
import { useCuesStore } from '../store/cues-store';
import { useHealthBarsStore } from '../store/health-bars-store';
import { useHealthStore } from '../store/health-store';
import { useNeedsStore } from '../store/needs-store';
import { usePeopleStore } from '../store/people-store';
import { useSettingsStore } from '../store/settings-store';
import { useSunlightStore } from '../store/sunlight-store';
import { useTidinessStore } from '../store/tidiness-store';
import { useTimerStore } from '../store/timer-store';
import { useWakeBonusStore } from '../store/wake-bonus-store';
import type { HealthState, HealthSunStretch } from '../types/health-bar';
import { withSyncedCardio } from '../utils/cardio-days-utils';
import { getDayStartTimestamp, toDateString } from '../utils/date-utils';
import { buildHealthInput, getHealthSunlight } from '../utils/health-input';
import { type HealthCheckpoint, HealthReplay } from '../utils/health-replay';
import '../utils/home-stay-source';
import { readHomeStays } from '../utils/home-stay-utils';
import { getRunningTimers } from '../utils/need-level-utils';
import { runSliced } from '../utils/run-sliced';

const TICK_MS = 60_000;
/** Several stores often change together (a log, then its need); wait for them before starting. */
const SETTLE_MS = 50;
/** The outdoor time is slower to work out, so it isn't redone every minute. */
const SUN_REFRESH_MS = 5 * 60_000;

export interface HealthSnapshot {
  health: HealthState;
  now: number;
}

let sunCache: { state: unknown; places: unknown; at: number; stretches: HealthSunStretch[] } | undefined;

function readSunlight(now: number, dayCutoffHour: number): HealthSunStretch[] {
  const state = useSunlightStore.getState();
  const { places, removedPlaces } = useCuesStore.getState();
  const fresh =
    sunCache && sunCache.state === state && sunCache.places === places && now - sunCache.at < SUN_REFRESH_MS;
  if (!sunCache || !fresh) {
    sunCache = {
      state,
      places,
      at: now,
      stretches: getHealthSunlight(state, places, removedPlaces, now, dayCutoffHour),
    };
  }
  return sunCache.stretches;
}

function readInput(now: number) {
  const { behaviors, categories } = useBehaviorStore.getState();
  const { needs, checkIns, rateHistory } = useNeedsStore.getState();
  const { spots, marks } = useTidinessStore.getState();
  const { lockedBehaviorId, startTimestamp, stopTimestamp, parked } = useTimerStore.getState();
  const { dayCutoffHour, hidePrivate } = useSettingsStore.getState();
  return buildHealthInput({
    settings: useHealthBarsStore.getState(),
    behaviors,
    categories,
    needs,
    checkIns,
    rateHistory,
    spots,
    marks,
    urges: useCravingsStore.getState().urges,
    timers: getRunningTimers(lockedBehaviorId, startTimestamp, stopTimestamp, parked, now),
    azmByDay: withSyncedCardio(useHealthStore.getState().azmByDay, useHealthBarsStore.getState().cardioDays),
    sunlight: readSunlight(now, dayCutoffHour),
    homeStays: readHomeStays(now),
    targetSleepHours: useWakeBonusStore.getState().targetSleepHours,
    hidePrivate,
    todayStart: getDayStartTimestamp(toDateString(new Date(now), dayCutoffHour), dayCutoffHour),
  });
}

/**
 * One copy of the health for the whole app. The first replay walks the whole history in small slices; after that it
 * carries on from a checkpoint two days back, so a new log or the next minute costs almost nothing. Readers keep the
 * last result until the new one is ready, and nothing runs while nobody reads it.
 */
let snapshot: HealthSnapshot | undefined;
let checkpoint: HealthCheckpoint | undefined;
let stopReplay: (() => void) | undefined;
let settleTimer: ReturnType<typeof setTimeout> | undefined;
let tickTimer: ReturnType<typeof setInterval> | undefined;
let unsubscribers: Array<() => void> = [];
const listeners = new Set<() => void>();

function replayNow() {
  stopReplay?.();
  const now = Date.now();
  const replay = new HealthReplay(readInput(now), now, checkpoint);
  stopReplay = runSliced(replay, () => {
    checkpoint = replay.checkpoint;
    snapshot = { health: replay.getState(), now };
    for (const listener of [...listeners]) listener();
  });
}

function schedule() {
  if (settleTimer !== undefined) clearTimeout(settleTimer);
  settleTimer = setTimeout(replayNow, SETTLE_MS);
}

/** Watches the parts of a store the replay reads. */
function watch<T>(store: { subscribe: (fn: (state: T, prev: T) => void) => () => void }, ...keys: Array<keyof T>) {
  return store.subscribe((state, prev) => {
    if (keys.some(key => state[key] !== prev[key])) schedule();
  });
}

function start() {
  unsubscribers = [
    watch(useBehaviorStore, 'behaviors', 'categories'),
    watch(useNeedsStore, 'needs', 'checkIns', 'rateHistory'),
    watch(useTidinessStore, 'spots', 'marks'),
    watch(useTimerStore, 'lockedBehaviorId', 'startTimestamp', 'stopTimestamp', 'parked'),
    watch(useSettingsStore, 'dayCutoffHour', 'hidePrivate'),
    watch(useCravingsStore, 'urges'),
    watch(useHealthStore, 'azmByDay'),
    watch(useHealthBarsStore, 'needTargets', 'rates', 'cardioDays'),
    watch(useWakeBonusStore, 'targetSleepHours'),
    watch(usePeopleStore, 'people'),
    watch(useSunlightStore, 'enabled', 'events', 'manualSessions', 'deletedRanges', 'pause', 'pauses'),
  ];
  tickTimer = setInterval(schedule, TICK_MS);
  schedule();
}

function stop() {
  for (const unsubscribe of unsubscribers) unsubscribe();
  unsubscribers = [];
  if (tickTimer !== undefined) clearInterval(tickTimer);
  if (settleTimer !== undefined) clearTimeout(settleTimer);
  stopReplay?.();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) start();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) stop();
  };
}

const subscribeNothing = () => () => {};
const getNothing = () => undefined;
const getSnapshot = () => snapshot;

/** Mind and Body health now. Undefined while the bars are off, or until the first replay is done. */
export function useHealthBars(): HealthSnapshot | undefined {
  const enabled = useHealthBarsStore(state => state.enabled);
  return useSyncExternalStore(enabled ? subscribe : subscribeNothing, enabled ? getSnapshot : getNothing);
}
