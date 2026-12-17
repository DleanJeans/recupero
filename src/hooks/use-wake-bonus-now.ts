import { useEffect, useState } from 'react';
import { useBehaviorStore } from '../store/behavior-store';
import { useWakeBonusStore } from '../store/wake-bonus-store';
import { getWakeIndex, getWakeStateAt, type WakeState } from '../utils/wake-bonus-utils';

const TICK_MS = 60_000;

/** The wake-up bonus right now (or at `at`), refreshed each minute. Undefined when off or with no recent sleep. */
export function useWakeBonusAt(at?: number): (WakeState & { now: number }) | undefined {
  // Sleep logs and settings rebuild the index; reading them here re-renders when that happens.
  useBehaviorStore(state => state.behaviors);
  const enabled = useWakeBonusStore(state => state.enabled);
  useWakeBonusStore(state => state.plateauHours);
  useWakeBonusStore(state => state.targetSleepHours);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (at != null) return;
    const interval = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(interval);
  }, [at]);

  const index = getWakeIndex();
  if (!enabled || !index) return undefined;
  const ts = at ?? now;
  const state = getWakeStateAt(index, ts);
  return state ? { ...state, now: ts } : undefined;
}
