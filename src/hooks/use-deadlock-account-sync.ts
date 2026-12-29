import { useEffect } from 'react';
import { useDeadlockStore } from '../store/deadlock-store';
import { useSettingsStore } from '../store/settings-store';
import { reconcileDeadlockAccount } from '../utils/deadlock-account-utils';

function reconcile() {
  const { accountId, accountAt, adoptAccount } = useDeadlockStore.getState();
  const { deadlockAccount, setDeadlockAccount } = useSettingsStore.getState();
  const { publish, adopt } = reconcileDeadlockAccount({ accountId, accountAt }, deadlockAccount);
  if (publish) setDeadlockAccount(publish);
  if (adopt) adoptAccount(adopt);
}

/** Keeps this device's Deadlock account the same as the one in the settings Cloud sync carries, both ways. */
export function useDeadlockAccountSync(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    reconcile();
    const stopDeadlock = useDeadlockStore.subscribe((state, prev) => {
      if (state.accountId !== prev.accountId || state.accountAt !== prev.accountAt) reconcile();
    });
    const stopSettings = useSettingsStore.subscribe((state, prev) => {
      if (state.deadlockAccount !== prev.deadlockAccount) reconcile();
    });
    return () => {
      stopDeadlock();
      stopSettings();
    };
  }, [enabled]);
}
