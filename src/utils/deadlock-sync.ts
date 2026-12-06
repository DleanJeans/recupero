import { useBehaviorStore } from '../store/behavior-store';
import { useCuesStore } from '../store/cues-store';
import { useDeadlockStore } from '../store/deadlock-store';
import { fetchDeadlockMatches } from './deadlock-api';
import {
  DEADLOCK_SYNC_GAP_MS,
  getMatchesToRemindAbout,
  getNewMatches,
  getReminderWaitMin,
  getSyncedMatches,
} from './deadlock-utils';
import { presentReminderNotification, scheduleDelayedReminder } from './reminder-notifications';
import { getDeadlockMatchReminders } from './reminder-utils';

let syncInFlight: Promise<void> | null = null;

/** Starts the "after a Deadlock match" reminders for one finished match, each after its own delay. */
async function remindAboutMatch(match: Parameters<typeof getReminderWaitMin>[0], now: number): Promise<void> {
  const { cues, places } = useCuesStore.getState();
  const { behaviors } = useBehaviorStore.getState();
  for (const { cue, delayMin } of getDeadlockMatchReminders(cues)) {
    const waitMin = getReminderWaitMin(match, delayMin, now);
    try {
      if (waitMin <= 0) await presentReminderNotification(cue, places, behaviors, now);
      else await scheduleDelayedReminder(cue, waitMin, places, behaviors);
    } catch (error) {
      console.warn('Deadlock reminder failed', error);
    }
  }
}

async function runSync(accountId: string): Promise<void> {
  const store = useDeadlockStore.getState();
  store.setSyncing(true);
  const now = Date.now();
  try {
    const matches = await fetchDeadlockMatches(accountId);
    const { seenMatchIds, loggedMatchIds, behaviorId } = useDeadlockStore.getState();
    const newMatches = getNewMatches(matches, seenMatchIds);
    // Logging has its own list: matches seen while no behaviour was chosen still need a log once one is.
    const toLog = behaviorId ? getNewMatches(matches, loggedMatchIds) : [];
    if (behaviorId) useBehaviorStore.getState().addDeadlockMatchLogs(behaviorId, toLog);
    // The first sync only imports history: old matches must not fire reminders.
    const firstSync = useDeadlockStore.getState().lastSyncAt == null;
    if (!firstSync) {
      for (const match of getMatchesToRemindAbout(newMatches, now)) await remindAboutMatch(match, now);
    }
    useDeadlockStore.getState().recordSync({
      at: now,
      newMatches,
      loggedMatches: toLog,
      foundMatches: getSyncedMatches(matches, toLog, behaviorId != null),
    });
  } catch (error) {
    useDeadlockStore.getState().recordSync({
      at: now,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

/** Pulls new Deadlock matches into the chosen behaviour and fires "after a Deadlock match" reminders.
 *  Skips when synced a moment ago unless forced. */
export function syncDeadlock(options: { force?: boolean } = {}): Promise<void> {
  if (syncInFlight) return syncInFlight;
  const { accountId, lastSyncAt } = useDeadlockStore.getState();
  if (!accountId) return Promise.resolve();
  if (!options.force && lastSyncAt != null && Date.now() - lastSyncAt < DEADLOCK_SYNC_GAP_MS) {
    return Promise.resolve();
  }
  syncInFlight = runSync(accountId).finally(() => {
    syncInFlight = null;
    useDeadlockStore.getState().setSyncing(false);
  });
  return syncInFlight;
}
