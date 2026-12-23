import { useEffect, useMemo, useState } from 'react';
import { useBehaviorStore } from '../store/behavior-store';
import { useCravingsStore } from '../store/cravings-store';
import type { BehaviorEntry } from '../types/behavior';
import type { CopingUrge } from '../types/urge';
import { getCopingUrgeItems, type UrgeState } from '../utils/urge-utils';

export interface CopingUrgeItem {
  urge: CopingUrge;
  behavior: BehaviorEntry;
  state: UrgeState;
}

const TICK_MS = 60_000;

/** Coping urges with their current level, highest (relative to the line) first. Archived behaviours are left out. */
export function useCopingUrges(): { items: CopingUrgeItem[]; now: number } {
  const behaviors = useBehaviorStore(state => state.behaviors);
  const urges = useCravingsStore(state => state.urges);
  const cravings = useCravingsStore(state => state.cravings);
  const checkIns = useCravingsStore(state => state.urgeCheckIns);
  const [tick, setTick] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setTick(Date.now()), TICK_MS);
    return () => clearInterval(interval);
  }, []);

  // Read the clock whenever the data changes too, not only on the minute tick: a screen that stayed mounted
  // (the Cravings tab under an urge's screen) would otherwise skip a check-in made after its last tick.
  const { items, now } = useMemo(() => {
    const now = Math.max(tick, Date.now());
    return { items: getCopingUrgeItems(behaviors, urges, cravings, checkIns, now), now };
  }, [behaviors, urges, cravings, checkIns, tick]);

  return { items, now };
}
