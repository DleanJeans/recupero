import { Platform } from 'react-native';
import { useBehaviorStore } from '../store/behavior-store';
import { useCuesStore } from '../store/cues-store';
import { useHealthBarsStore } from '../store/health-bars-store';
import { useHealthStore } from '../store/health-store';
import type { HealthSleep } from '../types/health';
import { toDateString } from './date-utils';
import { checkGoogleHealthIdentity, fetchAzmDays, fetchSleeps, GoogleHealthError } from './google-health-api';
import { type GoogleSignIn, getFreshTokens, revokeGoogleHealth, signInToGoogle } from './google-health-auth';
import { getFreshWakeSleep, getHealthSyncStart, HEALTH_AUTO_SYNC_GAP_MS, mergeAzmDays } from './google-health-utils';
import { presentReminderNotification } from './reminder-notifications';
import { getWakeupReminders } from './reminder-utils';

let syncInFlight: Promise<void> | null = null;

function describeError(error: unknown): string {
  if (error instanceof GoogleHealthError) {
    if (error.code === 'ACCOUNT_NOT_LINKED') {
      return 'This Google account isn’t linked to Fitbit yet. Open the Fitbit / Google Health app once, then sync again.';
    }
    if (error.status === 401) return 'Google Health signed you out. Connect again.';
    if (error.status === 403)
      return 'Google Health refused access. Check the permissions you allowed and connect again.';
  }
  return error instanceof Error ? error.message : String(error);
}

/**
 * Signs in, checks the account is linked, then syncs. The same sign-in also turns on Cloud sync when it's
 * off. Returns an error message, or undefined on success/cancel.
 */
export async function connectGoogleHealth(): Promise<string | undefined> {
  let signIn: GoogleSignIn | undefined;
  try {
    signIn = await signInToGoogle();
    if (!signIn) return undefined;
    await checkGoogleHealthIdentity(signIn.tokens.accessToken);
    useHealthStore.getState().setTokens(signIn.tokens);
  } catch (error) {
    return describeError(error);
  }
  if (signIn.idToken) onGoogleSignIn?.(signIn.idToken);
  await syncGoogleHealth({ force: true });
  return useHealthStore.getState().lastError;
}

/** Cloud sync's hook for a Google Health sign-in's ID token (set by cloud-sync.ts, to avoid an import cycle) */
let onGoogleSignIn: ((idToken: string) => void) | undefined;
export function setGoogleSignInListener(listener: (idToken: string) => void): void {
  onGoogleSignIn = listener;
}

/**
 * Takes the Google Health tokens from a Cloud sync sign-in when Google Health isn't connected yet. Quietly
 * does nothing when the account isn't linked to Fitbit or Health access was unticked on Google's screen.
 */
export async function adoptGoogleHealthTokens(tokens: GoogleSignIn['tokens']): Promise<void> {
  if (useHealthStore.getState().tokens) return;
  try {
    await checkGoogleHealthIdentity(tokens.accessToken);
  } catch {
    return;
  }
  useHealthStore.getState().setTokens(tokens);
  await syncGoogleHealth({ force: true });
}

export async function disconnectGoogleHealth(): Promise<void> {
  const { tokens, disconnect } = useHealthStore.getState();
  disconnect();
  if (tokens) await revokeGoogleHealth(tokens);
}

/** Pulls sleep into the chosen behaviour and daily Active Zone Minutes. Skips when synced recently unless forced. */
export function syncGoogleHealth(options: { force?: boolean } = {}): Promise<void> {
  if (syncInFlight) return syncInFlight;
  const { tokens, lastSyncAt } = useHealthStore.getState();
  if (!tokens) return Promise.resolve();
  if (!options.force && lastSyncAt != null && Date.now() - lastSyncAt < HEALTH_AUTO_SYNC_GAP_MS) {
    return Promise.resolve();
  }
  syncInFlight = runSync().finally(() => {
    syncInFlight = null;
    useHealthStore.getState().setSyncing(false);
  });
  return syncInFlight;
}

/** A fresh main sleep that just ended means you woke up: fire the "Wake up" reminders once for it. */
async function fireWakeupReminders(sleeps: HealthSleep[], now: number): Promise<void> {
  const health = useHealthStore.getState();
  const sleep = getFreshWakeSleep(sleeps, health.wakeFiredSleepIds, now);
  if (!sleep) return;
  health.markWakeFired(sleep.id);
  const { cues, places } = useCuesStore.getState();
  const { behaviors } = useBehaviorStore.getState();
  for (const cue of getWakeupReminders(cues)) {
    await presentReminderNotification(cue, places, behaviors, now).catch(error =>
      console.warn('Wake-up reminder failed', error),
    );
  }
}

async function runSync(): Promise<void> {
  const health = useHealthStore.getState();
  if (!health.tokens) return;
  health.setSyncing(true);
  const now = Date.now();

  let accessToken: string;
  try {
    const tokens = await getFreshTokens(health.tokens);
    if (tokens !== health.tokens) health.setTokens(tokens);
    accessToken = tokens.accessToken;
  } catch (error) {
    // A refresh token that stopped working (revoked, or 7 days old while the Cloud app is in Testing).
    health.disconnect();
    health.recordSync({ at: now, error: `Google Health signed you out. Connect again. (${describeError(error)})` });
    return;
  }

  const since = getHealthSyncStart(health.lastSyncAt, now);
  const errors: string[] = [];
  let importedSleepIds: string[] | undefined;
  let azmByDay: Record<string, number> | undefined;

  const { sleepBehaviorId } = health;
  const sleepBehavior = sleepBehaviorId
    ? useBehaviorStore.getState().behaviors.find(b => b.id === sleepBehaviorId)
    : undefined;
  // The phone fires wake-up reminders; the web only pulls sleep and Active Zone Minutes
  const hasWakeReminders = Platform.OS !== 'web' && getWakeupReminders(useCuesStore.getState().cues).length > 0;
  if (sleepBehavior || hasWakeReminders) {
    try {
      const sleeps = await fetchSleeps(accessToken, since);
      if (sleepBehavior) {
        importedSleepIds = useBehaviorStore
          .getState()
          .applyHealthSleeps(sleepBehavior.id, sleeps, useHealthStore.getState().importedSleepIds);
      }
      await fireWakeupReminders(sleeps, now);
    } catch (error) {
      errors.push(`Sleep: ${describeError(error)}`);
    }
  }

  try {
    const firstDay = toDateString(new Date(since));
    const days = await fetchAzmDays(accessToken, firstDay, toDateString(new Date(now)));
    azmByDay = mergeAzmDays(useHealthStore.getState().azmByDay, days, firstDay, now);
  } catch (error) {
    errors.push(`Active Zone Minutes: ${describeError(error)}`);
  }

  useHealthStore.getState().recordSync({
    at: now,
    azmByDay,
    importedSleepIds,
    error: errors.length > 0 ? errors.join('\n') : undefined,
  });
  // The web can't sign in to Google Health: its health bars read the days from here.
  useHealthBarsStore.getState().setCardioDays(useHealthStore.getState().azmByDay);
}

/**
 * One-off import of older Fitbit sleep into the sleep behaviour (the regular sync only reads the last
 * days). Already imported sleeps are skipped. Returns how many were added, or an error message.
 */
export async function importOlderHealthSleeps(days: number): Promise<{ added: number } | { error: string }> {
  const health = useHealthStore.getState();
  const { sleepBehaviorId } = health;
  if (!health.tokens || !sleepBehaviorId) return { error: 'Connect Fitbit and pick a sleep behaviour first.' };
  try {
    const tokens = await getFreshTokens(health.tokens);
    if (tokens !== health.tokens) health.setTokens(tokens);
    const logCount = () => useBehaviorStore.getState().behaviors.find(b => b.id === sleepBehaviorId)?.logs.length ?? 0;
    const before = logCount();
    const sleeps = await fetchSleeps(tokens.accessToken, Date.now() - days * 24 * 60 * 60 * 1000, 80);
    const importedSleepIds = useBehaviorStore
      .getState()
      .applyHealthSleeps(sleepBehaviorId, sleeps, useHealthStore.getState().importedSleepIds);
    useHealthStore.setState({ importedSleepIds });
    return { added: Math.max(0, logCount() - before) };
  } catch (error) {
    return { error: describeError(error) };
  }
}
