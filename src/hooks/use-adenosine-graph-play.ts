import { useIsFocused } from '@react-navigation/native';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import {
  cancelAnimation,
  Easing,
  type SharedValue,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useAdenosineStore } from '../store/adenosine-store';
import { useHealthStore } from '../store/health-store';
import {
  getLastNightStart,
  getNewestSyncedEnd,
  getNewSleepStart,
  getReplayShare,
} from '../utils/adenosine-graph-utils';
import type { AdenosineSleep } from '../utils/adenosine-utils';

const PLAY_MS = 1500;
/** Before scrolling: the screen slides in and a new sleep's row settles first. */
const BEFORE_SCROLL_MS = 300;
/** The graph is at rest in the middle of the screen before its lines move. */
const SCROLL_MS = 500;
/** Lets the redrawn lines land before they play, so a year's worth doesn't eat the first frames. */
const AFTER_REDRAW_MS = 60;

interface AdenosineGraphPlayInput {
  /** Newest first. */
  sleeps: readonly AdenosineSleep[];
  /** The graph's time range. */
  start: number;
  end: number;
  scrollToGraph: () => void;
}

interface AdenosineGraphPlay {
  /** Share of the graph's width its lines are drawn to. */
  reveal: SharedValue<number>;
  /** Plays last night's part of the lines again. */
  replayLastNight: () => void;
  /** Plays all the lines from the left. Call it together with the change that redraws them. */
  playFromLeft: () => void;
  /** Sync now was pressed: new sleep it brings scrolls to the graph and plays. */
  onSyncPress: () => void;
  /** The screen was touched: a sync by itself no longer scrolls it away, its sleep plays on the next visit. */
  onTouch: () => void;
}

/** When the Adenosine graph's lines play: sleep synced since the last time, a tap, or a redraw from the left. */
export function useAdenosineGraphPlay({
  sleeps,
  start,
  end,
  scrollToGraph,
}: AdenosineGraphPlayInput): AdenosineGraphPlay {
  const reveal = useSharedValue(1);
  const seenSleepEnd = useAdenosineStore(state => state.seenSleepEnd);
  const markSleepSeen = useAdenosineStore(state => state.markSleepSeen);
  const syncing = useHealthStore(state => state.syncing);
  const focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState !== 'background');
  const [redraws, setRedraws] = useState(0);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const touched = useRef(false);
  const syncPressed = useRef(false);
  const visible = focused && active;

  const stopTimers = () => {
    for (const timer of timers.current) clearTimeout(timer);
    timers.current = [];
  };
  const play = (delay = 0) => {
    reveal.value = withDelay(delay, withTiming(1, { duration: PLAY_MS, easing: Easing.inOut(Easing.quad) }));
  };
  /** Takes the lines back to `share` of the width, ready to play. */
  const rewind = (share: number) => {
    stopTimers();
    cancelAnimation(reveal);
    reveal.value = share;
  };

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setActive(state !== 'background'));
    return () => subscription.remove();
  }, []);

  useEffect(() => stopTimers, []);

  // Coming back to the screen or the app is a new visit.
  useEffect(() => {
    if (visible) touched.current = false;
  }, [visible]);

  useEffect(() => {
    if (!visible || (touched.current && !syncPressed.current)) return;
    const from = getNewSleepStart(sleeps, seenSleepEnd);
    const newest = getNewestSyncedEnd(sleeps);
    if (from == null || newest == null) return;
    syncPressed.current = false;
    markSleepSeen(newest);
    rewind(getReplayShare(from, start, end));
    timers.current = [setTimeout(scrollToGraph, BEFORE_SCROLL_MS), setTimeout(play, BEFORE_SCROLL_MS + SCROLL_MS)];
  }, [visible, sleeps, seenSleepEnd]);

  // After the effect above, so a sync that brought sleep has played by now: one that didn't is over.
  useEffect(() => {
    if (!syncing) syncPressed.current = false;
  }, [syncing]);

  useEffect(() => {
    if (redraws > 0) play(AFTER_REDRAW_MS);
  }, [redraws]);

  return {
    reveal,
    replayLastNight: () => {
      const from = getLastNightStart(sleeps);
      if (from == null) return;
      rewind(getReplayShare(from, start, end));
      play();
    },
    playFromLeft: () => {
      rewind(0);
      setRedraws(count => count + 1);
    },
    onSyncPress: () => {
      syncPressed.current = true;
    },
    onTouch: () => {
      touched.current = true;
    },
  };
}
