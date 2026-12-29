import { DEADLOCK_HERO_NAMES } from '../data/deadlock-heroes';
import { useBehaviorStore } from '../store/behavior-store';
import { useCuesStore } from '../store/cues-store';
import { useDeadlockStore } from '../store/deadlock-store';
import type { DeadlockMatch } from '../types/deadlock';
import { fetchBlitzMatch, fetchBlitzMatchIds } from './blitz-api';
import { selectBlitzMatchIds } from './blitz-utils';
import { fetchDeadlockHeroes, fetchDeadlockMatches } from './deadlock-api';
import {
  DEADLOCK_SYNC_GAP_MS,
  getMatchesToRemindAbout,
  getNewMatches,
  getReminderWaitMin,
  getSyncedMatches,
  HERO_LIST_RETRY_MS,
  mergeSyncedMatches,
} from './deadlock-utils';
import { presentReminderNotification, scheduleDelayedReminder } from './reminder-notifications';
import { getDeadlockMatchReminders, getRemindersForLoggedBehavior } from './reminder-utils';

let syncInFlight: Promise<void> | null = null;

/** Starts the "after a Deadlock match" reminders for one finished match, each after its own delay. */
async function remindAboutMatch(match: Parameters<typeof getReminderWaitMin>[0], now: number): Promise<void> {
  const { cues, places } = useCuesStore.getState();
  const { behaviors } = useBehaviorStore.getState();
  const { behaviorId } = useDeadlockStore.getState();
  // Synced logs carry a source, so the "after logging <behavior>" reminders never see them: start those here too.
  const afterLogging = behaviorId ? getRemindersForLoggedBehavior(cues, behaviorId, behaviors) : [];
  const seen = new Set<string>();
  const reminders = [...getDeadlockMatchReminders(cues), ...afterLogging].filter(({ cue }) => {
    if (seen.has(cue.id)) return false;
    seen.add(cue.id);
    return true;
  });
  for (const { cue, delayMin } of reminders) {
    const waitMin = getReminderWaitMin(match, delayMin, now);
    try {
      if (waitMin <= 0) await presentReminderNotification(cue, places, behaviors, now);
      else await scheduleDelayedReminder(cue, waitMin, places, behaviors);
    } catch (error) {
      console.warn('Deadlock reminder failed', error);
    }
  }
}

/** Looks up hero names and portraits when a match has a hero without a name or portrait code. A failure is retried later. */
async function refreshHeroes(matches: DeadlockMatch[]): Promise<void> {
  const { heroNames, heroCodes, heroesFetchedAt } = useDeadlockStore.getState();
  const complete = matches.every(
    match =>
      (heroNames[match.heroId] != null || DEADLOCK_HERO_NAMES[match.heroId] != null) && heroCodes[match.heroId] != null,
  );
  if (complete || (heroesFetchedAt != null && Date.now() - heroesFetchedAt < HERO_LIST_RETRY_MS)) return;
  const now = Date.now();
  try {
    const { names, codes } = await fetchDeadlockHeroes();
    useDeadlockStore.getState().setHeroes({ names, codes, at: now });
  } catch (error) {
    useDeadlockStore.getState().markHeroesFetched(now);
    console.warn('Deadlock hero list failed', error);
  }
}

/** The matches to process this sync and the ids to skip for good, from Blitz (with custom and bot matches). */
async function loadFromBlitz(accountId: string): Promise<{ matches: DeadlockMatch[]; skippedIds: number[] }> {
  const { seenMatchIds, loggedMatchIds, behaviorId, lastSyncAt } = useDeadlockStore.getState();
  const ids = await fetchBlitzMatchIds(accountId);
  const { fetch: toFetch, skip } = selectBlitzMatchIds({
    ids,
    seenIds: seenMatchIds,
    loggedIds: loggedMatchIds,
    hasBehavior: behaviorId != null,
    firstSync: lastSyncAt == null,
  });
  const matches: DeadlockMatch[] = [];
  for (const id of toFetch) {
    const match = await fetchBlitzMatch(accountId, id);
    if (match) matches.push(match);
  }
  return { matches, skippedIds: skip };
}

/** Blitz first; if it can't be reached the community Deadlock API (no custom matches) is used instead. */
async function loadMatches(accountId: string): Promise<{ matches: DeadlockMatch[]; skippedIds: number[] }> {
  try {
    return await loadFromBlitz(accountId);
  } catch (blitzError) {
    console.warn('Blitz sync failed, using the Deadlock API', blitzError);
    try {
      return { matches: await fetchDeadlockMatches(accountId), skippedIds: [] };
    } catch {
      throw blitzError;
    }
  }
}

async function runSync(accountId: string): Promise<void> {
  const store = useDeadlockStore.getState();
  store.setSyncing(true);
  const now = Date.now();
  try {
    const { matches, skippedIds } = await loadMatches(accountId);
    await refreshHeroes(matches);
    // Changed meanwhile (here or by another device): these matches are the old account's
    if (useDeadlockStore.getState().accountId !== accountId) return;
    const { seenMatchIds, loggedMatchIds, behaviorId, lastMatches } = useDeadlockStore.getState();
    const newMatches = getNewMatches(matches, seenMatchIds);
    // Logging has its own list: matches seen while no behaviour was chosen still need a log once one is.
    const toLog = behaviorId ? getNewMatches(matches, loggedMatchIds) : [];
    if (behaviorId) useBehaviorStore.getState().addDeadlockMatchLogs(behaviorId, toLog, matches);
    // The first sync only imports history: old matches must not fire reminders.
    const firstSync = useDeadlockStore.getState().lastSyncAt == null;
    if (!firstSync) {
      for (const match of getMatchesToRemindAbout(newMatches, now)) await remindAboutMatch(match, now);
    }
    useDeadlockStore.getState().recordSync({
      at: now,
      newMatches,
      loggedMatches: toLog,
      skippedIds,
      foundMatches: mergeSyncedMatches(lastMatches, getSyncedMatches(matches, toLog, behaviorId != null)),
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
