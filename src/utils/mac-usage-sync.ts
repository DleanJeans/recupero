import { collection, doc, getDoc, onSnapshot, query, setDoc, where } from 'firebase/firestore';
import { useBehaviorStore } from '../store/behavior-store';
import { useCloudSyncStore } from '../store/cloud-sync-store';
import { useMacUsageStore } from '../store/mac-usage-store';
import { useSettingsStore } from '../store/settings-store';
import { syncNow } from './cloud-sync';
import { MS_PER_DAY } from './date-utils';
import { firestore } from './firebase-app';
import { getMacTrackedText, hasNewMacBlocks, type MacBlock, parseMacApps, parseMacBlocks } from './mac-usage-utils';

/** How far back to read. The Mac sends the last 7 days, and an older document was last changed before that. */
const READ_DAYS = 9;
const READ_RETRY_MS = 60_000;

/**
 * Turns time from the Recupero Mac app (mac/) into logs, and tells the Mac which apps to send. Works while someone is
 * signed in to cloud sync, and only after a sync here: older behaviors would tell the Mac the wrong apps.
 * Returns a function that stops it.
 */
export function startMacUsageSync(): () => void {
  let uid: string | null = null;
  let stopReading: (() => void) | null = null;
  let blocks: MacBlock[] = [];
  /** The blocks that were here when the running sync started: that sync's pull is newer than them */
  let blocksAtSyncStart: MacBlock[] = [];
  /** Set while waiting to read again after the cloud refused */
  let retry: ReturnType<typeof setTimeout> | undefined;
  /** The `tracked` document as the cloud has it, once read */
  let told: string | null = null;

  const mac = (name: string) => doc(firestore(), 'users', uid as string, 'macUsage', name);

  const read = () => {
    const recent = query(
      collection(firestore(), 'users', uid as string, 'macUsage'),
      where('updatedAt', '>', Date.now() - READ_DAYS * MS_PER_DAY),
    );
    stopReading = onSnapshot(
      recent,
      snapshot => {
        const docs = snapshot.docs.map(d => d.data());
        const apps = docs.filter(d => d.kind === 'apps').map(d => d.data);
        useMacUsageStore.setState({ apps: apps.length > 0 ? parseMacApps(apps) : null });
        blocks = snapshot.docs.flatMap(d => {
          const data = d.data();
          return data.kind === 'day' ? parseMacBlocks(data.data, Date.now(), d.id) : [];
        });
        // This device may have just woken up with old logs. Adding to them before other devices' deletes and edits are
        // in would count as a change here too, and the merge would undo those. So sync first, then add.
        if (hasNewMacBlocks(useBehaviorStore.getState().behaviors, blocks)) void syncNow();
      },
      // Also when the cloud's rules don't have macUsage yet: try again, so pasting them needs no restart
      e => {
        console.warn('Mac usage: reading stopped, trying again', e);
        stopReading = null;
        clearTimeout(retry);
        retry = setTimeout(read, READ_RETRY_MS);
      },
    );
  };

  const tell = async (account: string) => {
    const { appLogMergeGapMin, dayCutoffHour } = useSettingsStore.getState();
    const text = getMacTrackedText(useBehaviorStore.getState().behaviors, appLogMergeGapMin, dayCutoffHour);
    try {
      if (told === null) {
        const saved = (await getDoc(mac('tracked'))).data()?.data;
        if (uid !== account) return;
        told = typeof saved === 'string' ? saved : '';
      }
      if (told === text) return;
      told = text;
      await setDoc(mac('tracked'), { kind: 'tracked', data: text });
    } catch (e) {
      told = null;
      console.warn('Mac usage: could not say which apps are tracked', e);
    }
  };

  const stop = () => {
    stopReading?.();
    stopReading = null;
    clearTimeout(retry);
    uid = null;
    blocks = [];
    blocksAtSyncStart = [];
    told = null;
    useMacUsageStore.setState({ apps: null });
  };

  const unsubscribe = useCloudSyncStore.subscribe((state, prev) => {
    if (uid && state.user?.uid !== uid) stop();
    if (state.syncing && !prev.syncing) blocksAtSyncStart = blocks;
    const synced = prev.syncing && !state.syncing && !state.error && !state.pending;
    if (!state.user || !synced) return;
    if (!uid) {
      uid = state.user.uid;
      read();
    } else {
      // New blocks, or a behavior tracks a new Mac app since and its time was here already
      useBehaviorStore.getState().applyMacBlocks(blocksAtSyncStart);
    }
    void tell(uid);
  });

  return () => {
    unsubscribe();
    stop();
  };
}
