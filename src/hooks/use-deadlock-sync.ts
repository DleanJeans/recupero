import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useDeadlockStore } from '../store/deadlock-store';
import { syncDeadlock } from '../utils/deadlock-sync';
import { DEADLOCK_SYNC_GAP_MS } from '../utils/deadlock-utils';

/** Checks for new Deadlock matches on launch, when Recupero comes to the foreground and every couple of minutes while it is open. */
export function useDeadlockSync(enabled: boolean) {
  const watching = useDeadlockStore(state => state.accountId != null);
  useEffect(() => {
    if (!enabled || !watching) return;
    syncDeadlock();
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') syncDeadlock();
    }, DEADLOCK_SYNC_GAP_MS);
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') syncDeadlock();
    });
    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, [enabled, watching]);
}
