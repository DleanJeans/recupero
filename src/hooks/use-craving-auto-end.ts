import { useEffect } from 'react';
import { useBehaviorStore } from '../store/behavior-store';
import { useCravingsStore } from '../store/cravings-store';
import { getCravingAutoEnds } from '../utils/craving-utils';

/** Ends a running craving at the first log of its behaviour after it started (logged by hand or automatically). */
export function useCravingAutoEnd(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    const check = () => {
      const { cravings, updateCraving } = useCravingsStore.getState();
      for (const { id, endedAt } of getCravingAutoEnds(cravings, useBehaviorStore.getState().behaviors)) {
        updateCraving(id, { outcome: 'gaveIn', endedAt });
      }
    };
    check();
    const unsubscribeBehaviors = useBehaviorStore.subscribe((state, prev) => {
      if (state.behaviors !== prev.behaviors) check();
    });
    const unsubscribeCravings = useCravingsStore.subscribe((state, prev) => {
      if (state.cravings !== prev.cravings) check();
    });
    return () => {
      unsubscribeBehaviors();
      unsubscribeCravings();
    };
  }, [ready]);
}
