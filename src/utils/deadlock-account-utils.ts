import type { SyncedDeadlockAccount } from '../types/deadlock';

/** The one set or removed last. A tie goes to `cloud`, so every device settles on the same one. */
export function newerDeadlockAccount(
  mine: SyncedDeadlockAccount | undefined,
  cloud: SyncedDeadlockAccount | undefined,
): SyncedDeadlockAccount | undefined {
  if (!mine) return cloud;
  if (!cloud) return mine;
  return mine.at > cloud.at ? mine : cloud;
}

/**
 * What it takes to bring this device's Deadlock account and the synced one together: `publish` goes into the
 * synced settings, `adopt` into this device's Deadlock store. A device that never had an account publishes
 * nothing, so it can't wipe another's.
 */
export function reconcileDeadlockAccount(
  local: { accountId?: string; accountAt?: number },
  synced: SyncedDeadlockAccount | undefined,
): { publish?: SyncedDeadlockAccount; adopt?: SyncedDeadlockAccount } {
  const hasLocal = local.accountId != null || local.accountAt != null;
  const mine = hasLocal ? { id: local.accountId ?? '', at: local.accountAt ?? 0 } : undefined;
  const winner = newerDeadlockAccount(mine, synced);
  if (!winner) return {};
  if (winner === mine) return { publish: mine };
  if (mine && mine.id === winner.id && mine.at === winner.at) return {};
  return { adopt: winner };
}
