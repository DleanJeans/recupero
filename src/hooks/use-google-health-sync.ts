import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useBehaviorStore } from '../store/behavior-store';
import { useHealthStore } from '../store/health-store';
import { syncGoogleHealth } from '../utils/google-health-sync';
import { resolveSleepBehaviorId } from '../utils/google-health-utils';

/**
 * Syncs Google Health (Fitbit) sleep and Active Zone Minutes on launch, when Recupero comes to the foreground, and
 * when sleep gets a behaviour to go to (picked, or brought here by Cloud sync).
 */
export function useGoogleHealthSync(enabled: boolean) {
  const connected = useHealthStore(state => state.tokens != null);
  const active = enabled && connected;
  const sleepBehaviorId = useHealthStore(state => state.sleepBehaviorId);
  const sleepOff = useHealthStore(state => state.sleepOff);
  const sleepSyncedTo = useHealthStore(state => state.sleepSyncedTo);
  // After a failed sync the next foreground or Sync now tries again, so it can't loop here
  const idle = useHealthStore(state => !state.syncing && state.lastError == null);
  const target = useBehaviorStore(state =>
    active ? resolveSleepBehaviorId({ sleepBehaviorId, sleepOff }, state.behaviors) : undefined,
  );
  const sleepWaiting = target != null && target !== sleepSyncedTo;

  useEffect(() => {
    if (!active) return;
    syncGoogleHealth();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') syncGoogleHealth();
    });
    return () => subscription.remove();
  }, [active]);

  useEffect(() => {
    if (active && sleepWaiting && idle) syncGoogleHealth();
  }, [active, sleepWaiting, idle]);
}
