import { useEffect } from 'react';
import { useBehaviorStore } from '../store/behavior-store';
import { useCravingsStore } from '../store/cravings-store';
import { useIdentitiesStore } from '../store/identities-store';
import { useIdentityFillStore } from '../store/identity-fill-store';
import { useSettingsStore } from '../store/settings-store';
import { isApplyingCloudRecords } from '../utils/cloud-sync';
import { getIdentityFills, type VoteSource } from '../utils/identity-fill-utils';

/** Lines up a bar to fill whenever a new log or a ridden-out urge votes for an identity. Logs from another device were
 *  shown there, so a sync fills nothing. */
export function useIdentityFillWatch(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const check = (previous: VoteSource) => {
      const { identities } = useIdentitiesStore.getState();
      if (identities.length === 0 || isApplyingCloudRecords()) return;
      const current = {
        behaviors: useBehaviorStore.getState().behaviors,
        cravings: useCravingsStore.getState().cravings,
      };
      const { categories } = useBehaviorStore.getState();
      const { dayCutoffHour } = useSettingsStore.getState();
      const fills = getIdentityFills(identities, previous, current, Date.now(), dayCutoffHour, categories);
      if (fills.length > 0) useIdentityFillStore.getState().add(fills);
    };
    const stopBehaviors = useBehaviorStore.subscribe((state, before) => {
      if (state.behaviors === before.behaviors) return;
      check({ behaviors: before.behaviors, cravings: useCravingsStore.getState().cravings });
    });
    const stopCravings = useCravingsStore.subscribe((state, before) => {
      if (state.cravings === before.cravings) return;
      check({ behaviors: useBehaviorStore.getState().behaviors, cravings: before.cravings });
    });
    return () => {
      stopBehaviors();
      stopCravings();
    };
  }, [enabled]);
}
