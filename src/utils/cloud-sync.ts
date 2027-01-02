import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  collection,
  doc,
  getCountFromServer,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  query,
  serverTimestamp,
  startAfter,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { AppState, Platform } from 'react-native';
import { useAdenosineStore } from '../store/adenosine-store';
import { useBehaviorStore } from '../store/behavior-store';
import { useCheckInStore } from '../store/checkin-store';
import { useChecklistsStore } from '../store/checklists-store';
import { type SyncProgress, type SyncResult, useCloudSyncStore } from '../store/cloud-sync-store';
import { useCravingsStore } from '../store/cravings-store';
import { useCuesStore } from '../store/cues-store';
import { DASHBOARDS_STORAGE_KEY, useDashboardsStore } from '../store/dashboards-store';
import { useGuidedRoutinesStore } from '../store/guided-routines-store';
import { useHealthBarsStore } from '../store/health-bars-store';
import { IDENTITIES_STORAGE_KEY, useIdentitiesStore } from '../store/identities-store';
import { INVENTORY_STORAGE_KEY, useInventoryStore } from '../store/inventory-store';
import { useJournalStore } from '../store/journal-store';
import { useLevelUpStore } from '../store/level-up-store';
import { useMeasurementsStore } from '../store/measurements-store';
import { NAME_TRACKING_STORAGE_KEY, useNameTrackingStore } from '../store/name-tracking-store';
import { useNeedsStore } from '../store/needs-store';
import { PARTS_STORAGE_KEY, usePartsStore } from '../store/parts-store';
import { usePeopleStore } from '../store/people-store';
import { useProjectsStore } from '../store/projects-store';
import { SCREEN_USE_STORAGE_KEY, useScreenUseStore } from '../store/screen-use-store';
import { useSettingsStore } from '../store/settings-store';
import { useShopStore } from '../store/shop-store';
import { SIDEBAR_STORAGE_KEY, useSidebarStore } from '../store/sidebar-store';
import { useSunlightStore } from '../store/sunlight-store';
import { useSyncedAppsStore } from '../store/synced-apps-store';
import { useSyncedImagesStore } from '../store/synced-images-store';
import { useTidinessStore } from '../store/tidiness-store';
import { useTimerStore } from '../store/timer-store';
import { useUpNextStore } from '../store/up-next-store';
import { useWakeBonusStore } from '../store/wake-bonus-store';
import { canSignIn, onCloudUser, signInWithGoogle, signInWithIdToken, signOutCloud } from './cloud-auth';
import {
  applyToStore,
  changedItemKeys,
  hashText,
  type ItemTextCache,
  keepUnchangedItems,
  onlyDeviceOnlyChange,
  planSync,
  type RemoteRecord,
  receiveOnly,
  recordDocId,
  recordHash,
  recordStoreKey,
  removedRecordIds,
  SYNCED_KEYS,
  type SyncRecord,
  splitState,
} from './cloud-sync-records';
import {
  BACKGROUND_CHANGE_DELAY_MS,
  BACKGROUND_STORES,
  CHANGE_DELAY_MS,
  isBrowserOffline,
  isOwnEcho,
  REMOTE_CHANGE_DELAY_MS,
  shouldSyncOnAppState,
  shouldSyncOnReconnect,
} from './cloud-sync-schedule';
import { firestore } from './firebase-app';
import { setGoogleSignInListener } from './google-health-sync';
import { JOURNAL_STORAGE_KEY } from './journal-storage';
import { collectSyncedApps } from './synced-apps';
import { collectSyncedImages } from './synced-images';
import { missingTimerFields, TIMER_STORE_KEY } from './timer-sync-utils';

/** What this device last synced, kept on this device only */
export const SYNC_STATE_KEY = 'recupero-cloud-sync-state';
/** Pulls ask again for this much before the last pull, in case a write landed with an earlier server time */
const PULL_OVERLAP_MS = 60_000;
const PAGE_SIZE = 500;
const BATCH_OPS = 200;
const BATCH_BYTES = 1_000_000;
/** Firestore keeps up to 1 MiB in a document */
const MAX_RECORD_CHARS = 900_000;

type MergeFn = (persisted: unknown, current: never) => unknown;

interface PersistedStore {
  getState: () => object;
  persist: {
    getOptions: () => { name?: string; version?: number; partialize?: (state: never) => unknown; merge?: MergeFn };
    // Method syntax, so each store's own typed merge fits
    setOptions(options: { merge?: MergeFn }): void;
    rehydrate: () => Promise<void> | void;
  };
}

/** The synced stores by storage key (cloud-sync-records.ts SYNCED_STORES lists what each splits) */
const STORES: Record<string, PersistedStore> = {
  // Before the levels and behaviors, whose XP it changes
  'recupero-wake-bonus': useWakeBonusStore,
  // Before the behaviors, so the levels another device saw are in before its new logs are compared with them
  'recupero-level-up': useLevelUpStore,
  'recupero-behaviors': useBehaviorStore,
  'recupero-cues': useCuesStore,
  'recupero-cravings': useCravingsStore,
  'recupero-needs': useNeedsStore,
  'recupero-people': usePeopleStore,
  [NAME_TRACKING_STORAGE_KEY]: useNameTrackingStore,
  'recupero-tidiness': useTidinessStore,
  'recupero-shop': useShopStore,
  [INVENTORY_STORAGE_KEY]: useInventoryStore,
  [DASHBOARDS_STORAGE_KEY]: useDashboardsStore,
  'recupero-checklists': useChecklistsStore,
  'recupero-guided-routines': useGuidedRoutinesStore,
  'recupero-projects': useProjectsStore,
  [IDENTITIES_STORAGE_KEY]: useIdentitiesStore,
  [PARTS_STORAGE_KEY]: usePartsStore,
  'recupero-up-next': useUpNextStore,
  [JOURNAL_STORAGE_KEY]: useJournalStore as unknown as PersistedStore,
  'recupero-settings': useSettingsStore,
  'recupero-adenosine': useAdenosineStore,
  [SCREEN_USE_STORAGE_KEY]: useScreenUseStore,
  'recupero-health-bars': useHealthBarsStore,
  'recupero-checkin': useCheckInStore,
  'recupero-sunlight': useSunlightStore,
  'recupero-measurements': useMeasurementsStore,
  'recupero-synced-images': useSyncedImagesStore,
  'recupero-synced-apps': useSyncedAppsStore,
  [TIMER_STORE_KEY]: useTimerStore,
  [SIDEBAR_STORAGE_KEY]: useSidebarStore,
};

interface SyncState {
  uid: string;
  /** The newest server time pulled, in ms */
  cursor: number;
  /** Each record's hash as of the last sync, by document id */
  hashes: Record<string, string>;
  lastSyncAt: number | null;
}

/** A store's data as zustand saves it ({ state, version }), from memory so it's never behind */
function storedState(store: PersistedStore): { state: unknown; version: number } {
  const options = store.persist.getOptions();
  const state = options.partialize ? options.partialize(store.getState() as never) : store.getState();
  return { state, version: options.version ?? 0 };
}

function storedText(store: PersistedStore): string {
  return JSON.stringify(storedState(store));
}

/** Each item's text and hash from the last sync, so an unchanged item isn't turned into text again */
const itemTextCache: ItemTextCache = new WeakMap();

/** A store's records, read from its state (the same records its stored text gives) */
function storeRecords(key: string, store: PersistedStore): SyncRecord[] {
  const { state, version } = storedState(store);
  return splitState(key, (state ?? {}) as Record<string, unknown>, version, itemTextCache);
}

async function readState(uid: string): Promise<SyncState> {
  try {
    const json = await AsyncStorage.getItem(SYNC_STATE_KEY);
    const state = json ? (JSON.parse(json) as SyncState) : null;
    // Another account's hashes say nothing about this one's cloud
    if (state?.uid === uid) return state;
  } catch {
    // Start over
  }
  return { uid, cursor: 0, hashes: {}, lastSyncAt: null };
}

const setProgress = (progress: SyncProgress | null) => useCloudSyncStore.setState({ progress });

const recordsCollection = (uid: string) => collection(firestore(), 'users', uid, 'records');

async function pull(uid: string, cursor: number): Promise<{ records: RemoteRecord[]; cursor: number }> {
  const records: RemoteRecord[] = [];
  let newest = cursor;
  let last: QueryDocumentSnapshot | null = null;
  const since = Timestamp.fromMillis(Math.max(0, cursor - PULL_OVERLAP_MS));
  let total = 0;
  try {
    total = (await getCountFromServer(query(recordsCollection(uid), where('serverAt', '>', since)))).data().count;
  } catch {
    // Unknown: the bar shows what's downloaded so far
  }
  let fetched = 0;
  if (total > 0) setProgress({ phase: 'downloading', done: 0, total });
  for (;;) {
    const parts: QueryConstraint[] = [
      where('serverAt', '>', since),
      orderBy('serverAt'),
      ...(last ? [startAfter(last)] : []),
      limit(PAGE_SIZE),
    ];
    const page = await getDocs(query(recordsCollection(uid), ...parts));
    for (const d of page.docs) {
      const v = d.data();
      const serverAt = v.serverAt instanceof Timestamp ? v.serverAt.toMillis() : 0;
      newest = Math.max(newest, serverAt);
      if (v.kind !== 'item' && v.kind !== 'rest') continue;
      records.push({
        kind: v.kind,
        id: String(v.id),
        data: v.deleted ? null : String(v.data),
        serverAt,
        intent: v.intent === true,
      });
    }
    fetched += page.docs.length;
    if (total > 0) setProgress({ phase: 'downloading', done: Math.min(fetched, total), total });
    if (page.docs.length < PAGE_SIZE) break;
    last = page.docs[page.docs.length - 1];
  }
  return { records, cursor: newest };
}

/** What this device sent last, by document id, so the live listener can tell its own writes coming back */
const sentHashes = new Map<string, string>();

async function push(uid: string, records: SyncRecord[]): Promise<number> {
  const db = firestore();
  let sent = 0;
  let batch = writeBatch(db);
  let ops = 0;
  let bytes = 0;
  const sendable = records.filter(r => (r.data?.length ?? 0) <= MAX_RECORD_CHARS);
  const weight = (r: SyncRecord) => (r.data?.length ?? 0) + 100;
  const total = sendable.reduce((sum, r) => sum + weight(r), 0);
  let uploaded = 0;
  let pending = 0;
  if (sendable.length > 0) setProgress({ phase: 'uploading', done: 0, total });
  const commit = async () => {
    if (ops === 0) return;
    await batch.commit();
    sent += ops;
    uploaded += pending;
    pending = 0;
    setProgress({ phase: 'uploading', done: uploaded, total });
    batch = writeBatch(db);
    ops = 0;
    bytes = 0;
  };
  for (const r of records) {
    const size = r.data?.length ?? 0;
    if (size > MAX_RECORD_CHARS) {
      console.warn(`Cloud sync: ${r.id} is too big to sync (${size} characters)`);
      continue;
    }
    if (ops >= BATCH_OPS || bytes + size > BATCH_BYTES) await commit();
    sentHashes.set(recordDocId(r), recordHash(r));
    batch.set(doc(db, 'users', uid, 'records', recordDocId(r)), {
      kind: r.kind,
      id: r.id,
      data: r.data,
      deleted: r.data === null,
      intent: r.intent === true,
      updatedAt: Date.now(),
      serverAt: serverTimestamp(),
    });
    ops++;
    bytes += size;
    pending += weight(r);
  }
  await commit();
  return sent;
}

/** Items deleted here that the cloud hasn't heard of yet, by document id (planSync's delete guard) */
export const DELETED_KEY = 'recupero-cloud-sync-deleted';
const deletedHere = new Set<string>();
let deletedLoaded: Promise<void> | null = null;

function loadDeleted(): Promise<void> {
  deletedLoaded ??= AsyncStorage.getItem(DELETED_KEY)
    .then(json => {
      for (const id of json ? (JSON.parse(json) as string[]) : []) deletedHere.add(id);
    })
    .catch(() => {});
  return deletedLoaded;
}

const saveDeleted = () => AsyncStorage.setItem(DELETED_KEY, JSON.stringify([...deletedHere])).catch(() => {});

let applying = false;

/** True while records from the cloud are being put into the stores, so what they bring isn't taken for something done here */
export const isApplyingCloudRecords = () => applying;

/** Puts records from the cloud (or merged) into the stores they belong to */
async function applyRecords(records: SyncRecord[]): Promise<void> {
  applying = true;
  try {
    for (const [key, store] of Object.entries(STORES)) {
      const next = applyToStore(key, storedText(store), records);
      if (next === null) continue;
      // Straight into memory, with no wait in between: writing and reading back could drop words typed meanwhile.
      // The store saves itself, and has no migrations to run.
      if (key === JOURNAL_STORAGE_KEY) {
        const { state } = JSON.parse(next) as { state: Record<string, unknown> };
        const changed = changedItemKeys(key, records);
        useJournalStore.setState(
          current =>
            keepUnchangedItems(
              key,
              { ...current, ...state },
              current as unknown as Record<string, unknown>,
              changed,
            ) as unknown as typeof current,
        );
        continue;
      }
      try {
        await AsyncStorage.setItem(key, next);
      } catch (e) {
        // The browser's storage can be full; icon pictures can still show until the page reloads
        if (key !== 'recupero-synced-images' && key !== 'recupero-synced-apps') throw e;
        if (key === 'recupero-synced-images')
          useSyncedImagesStore.setState((JSON.parse(next) as { state: { images: [] } }).state);
        else useSyncedAppsStore.setState((JSON.parse(next) as { state: { apps: [] } }).state);
        continue;
      }
      // Reads the store back from storage, running its migrations when the cloud's copy is older. Items the
      // sync didn't touch keep their objects, so the screens showing them don't redraw.
      const changed = changedItemKeys(key, records);
      const { merge } = store.persist.getOptions();
      store.persist.setOptions({
        merge: (persisted, current) =>
          keepUnchangedItems(
            key,
            (merge ? merge(persisted, current) : { ...(current as object), ...(persisted as object) }) as Record<
              string,
              unknown
            >,
            current as Record<string, unknown>,
            changed,
          ),
      });
      try {
        await store.persist.rehydrate();
      } finally {
        store.persist.setOptions({ merge });
      }
      // A timer stopped on another device: reading back keeps what memory had for fields storage leaves out
      if (key === TIMER_STORE_KEY)
        useTimerStore.setState(missingTimerFields((JSON.parse(next) as { state: Record<string, unknown> }).state));
    }
  } finally {
    applying = false;
  }
}

/** On the phone, copies the phone-only icon pictures the stores use into the synced images store */
async function collectImages(): Promise<void> {
  // Phone-only pictures: the web has none to copy, so it skips reading every store
  if (Platform.OS === 'web') return;
  try {
    await collectSyncedImages(
      Object.entries(STORES)
        .filter(([key]) => key !== 'recupero-synced-images' && key !== 'recupero-synced-apps')
        .flatMap(([key, store]) => storeRecords(key, store).map(r => r.data)),
    );
  } catch (e) {
    console.warn('Cloud sync: could not copy icon pictures', e);
  }
  try {
    await collectSyncedApps();
  } catch (e) {
    console.warn('Cloud sync: could not copy the app list', e);
  }
}

function readLocalRecords(): SyncRecord[] {
  return SYNCED_KEYS.flatMap(key => (STORES[key] ? storeRecords(key, STORES[key]) : []));
}

let running: Promise<SyncResult | null> | null = null;
/** Asked for while a sync was running: another full one, or another that only receives */
let againFull = false;
let againReceive = false;

function runSync(receive: boolean): Promise<SyncResult | null> {
  if (running) {
    if (receive) againReceive = true;
    else againFull = true;
    return running;
  }
  running = (async () => {
    let result: SyncResult | null = null;
    let onlyReceive = receive;
    do {
      againFull = false;
      againReceive = false;
      result = await syncOnce(onlyReceive);
      // A full sync receives too, so it covers both
      onlyReceive = !againFull;
    } while (againFull || againReceive);
    return result;
  })().finally(() => {
    running = null;
  });
  return running;
}

/** Sends this device's changes to the cloud and takes the cloud's, merging what both changed */
export function syncNow(): Promise<SyncResult | null> {
  return runSync(false);
}

/**
 * Takes the cloud's changes and sends nothing (coming back to the app or tab). What waits here to be sent
 * goes with the next change, or when the app goes away.
 */
export function receiveNow(): Promise<SyncResult | null> {
  return runSync(true);
}

let dirty = false;

/** The web version opened without internet: Firestore would wait for the network, so sync once it's back */
const offlineNow = () =>
  Platform.OS === 'web' && isBrowserOffline(typeof navigator === 'undefined' ? undefined : navigator);

async function syncOnce(receive: boolean): Promise<SyncResult | null> {
  const user = useCloudSyncStore.getState().user;
  if (!user) return null;
  if (offlineNow()) {
    // Changes wait on this device (IndexedDB) and go with the sync when the network comes back
    useCloudSyncStore.setState({ syncing: false, pending: dirty, progress: null });
    return null;
  }
  useCloudSyncStore.setState({
    syncing: true,
    error: null,
    progress: { phase: 'checking', done: 0, total: 0 },
    // A receive-only sync leaves what's waiting to be sent, and the sync that will send it, as they are
    ...(receive ? {} : { pending: false }),
  });
  try {
    if (!receive) {
      dirty = false;
      if (changeTimer) clearTimeout(changeTimer);
      changeTimer = null;
    }
    await loadDeleted();
    const state = await readState(user.uid);
    const pulled = await pull(user.uid, state.cursor);
    // Copying pictures to send is a change of its own, so a receive-only sync leaves it for a full one
    if (!receive) await collectImages();
    // Taken with the records: a delete made while this sync runs goes with the next one
    const deleted = new Set(deletedHere);
    const full = planSync(readLocalRecords(), pulled.records, state.hashes, deleted);
    const plan = receive ? receiveOnly(full, pulled.records, state.hashes) : full;
    // The stores with changes a receive-only sync didn't send, which the next full one does
    const held = receive ? full.push.map(recordStoreKey) : [];
    if (plan.apply.length > 0) {
      await applyRecords(plan.apply);
      // Another device's logs can overlap this one's. What this changes goes up with the next sync.
      if (receive) {
        // Without starting that sync now, which would upload right after coming back
        const before = useBehaviorStore.getState().behaviors;
        applying = true;
        try {
          useBehaviorStore.getState().countOverlapsOnce();
        } finally {
          applying = false;
        }
        if (useBehaviorStore.getState().behaviors !== before) held.push('recupero-behaviors');
      } else useBehaviorStore.getState().countOverlapsOnce();
    }
    const sent = await push(user.uid, plan.push);
    const now = Date.now();
    // Items went missing here: pull everything next, which brings them back
    const cursor = plan.lost ? 0 : pulled.cursor;
    const next: SyncState = { uid: user.uid, cursor, hashes: plan.hashes, lastSyncAt: now };
    await AsyncStorage.setItem(SYNC_STATE_KEY, JSON.stringify(next));
    // A receive-only sync sent no delete, so they're still to be heard of
    if (!receive && deleted.size > 0) {
      for (const id of deleted) deletedHere.delete(id);
      await saveDeleted();
    }
    if (plan.lost) {
      if (receive) againReceive = true;
      else againFull = true;
    }
    const result = { received: plan.apply.length, sent };
    // Leaving the app sends what waits
    if (held.length > 0) dirty = true;
    const waiting = held.some(key => !BACKGROUND_STORES.has(key));
    useCloudSyncStore.setState({
      syncing: false,
      progress: null,
      lastSyncAt: now,
      lastResult: result,
      ...(waiting ? { pending: true } : {}),
    });
    return result;
  } catch (e) {
    console.warn('Cloud sync failed', e);
    // What wasn't sent goes with the next sync
    if (!receive) dirty = true;
    useCloudSyncStore.setState({
      syncing: false,
      ...(receive ? {} : { pending: true }),
      progress: null,
      error: e instanceof Error ? e.message : String(e),
    });
    return null;
  }
}

let changeTimer: ReturnType<typeof setTimeout> | null = null;

let changeTimerDue = 0;

/**
 * Syncs a little after a change (a log, a task done, a setting), once changes stop coming, and shows it's
 * waiting. A background change (Sunlight tracking) waits longer and shows nothing.
 */
function syncSoon(background = false) {
  dirty = true;
  if (!useCloudSyncStore.getState().user) return;
  const delay = background ? BACKGROUND_CHANGE_DELAY_MS : CHANGE_DELAY_MS;
  // A background change doesn't push back a sync that's already due sooner
  if (background && changeTimer && changeTimerDue <= Date.now() + delay) return;
  if (!background) useCloudSyncStore.setState({ pending: true });
  if (changeTimer) clearTimeout(changeTimer);
  changeTimerDue = Date.now() + delay;
  changeTimer = setTimeout(() => {
    changeTimer = null;
    void syncNow();
  }, delay);
}

let stopListening: (() => void) | null = null;
let remoteTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Listens for records other devices send while this one is open, and syncs soon after, so a timer started
 * on the phone shows up on an open web page (and back) without waiting for the app to be reopened.
 */
function listenForChanges(uid: string, since: number): void {
  stopListening?.();
  const changes = query(recordsCollection(uid), where('serverAt', '>', Timestamp.fromMillis(since)));
  stopListening = onSnapshot(
    changes,
    snapshot => {
      const fromElsewhere = snapshot.docChanges().some(change => {
        if (change.type === 'removed' || change.doc.metadata.hasPendingWrites) return false;
        const v = change.doc.data();
        return !isOwnEcho(sentHashes.get(change.doc.id), hashText(v.deleted ? null : String(v.data)));
      });
      if (!fromElsewhere || remoteTimer) return;
      // Only receives: this fires on coming back to a tab too. A change made here has its own sync.
      remoteTimer = setTimeout(() => {
        remoteTimer = null;
        void receiveNow();
      }, REMOTE_CHANGE_DELAY_MS);
    },
    e => console.warn('Cloud sync: live updates stopped', e),
  );
}

function stopLiveUpdates(): void {
  stopListening?.();
  stopListening = null;
  if (remoteTimer) clearTimeout(remoteTimer);
  remoteTimer = null;
}

let started = false;

/**
 * Starts syncing whenever someone is signed in: on sign-in, after changes and when the app goes away, and
 * takes the other devices' changes when it comes back
 */
export function startCloudSync(): void {
  if (started) return;
  started = true;
  if (!canSignIn) {
    useCloudSyncStore.setState({ authReady: true });
    return;
  }
  void AsyncStorage.getItem(SYNC_STATE_KEY)
    .then(json => {
      const saved = json ? (JSON.parse(json) as SyncState) : null;
      if (saved) useCloudSyncStore.setState({ lastSyncAt: saved.lastSyncAt });
    })
    .catch(() => {});
  // Connecting Google Health on the phone signs in to Cloud sync too, when it's off
  setGoogleSignInListener(idToken => {
    if (useCloudSyncStore.getState().user) return;
    signInWithIdToken(idToken)
      .then(user => useCloudSyncStore.setState({ user, authReady: true }))
      .catch(e => console.warn('Cloud sync sign-in from Google Health failed', e));
  });
  onCloudUser(user => {
    useCloudSyncStore.setState({ user, authReady: true });
    stopLiveUpdates();
    if (!user) return;
    void syncNow().then(() => {
      // Still the same account once the first sync is done
      if (useCloudSyncStore.getState().user?.uid !== user.uid) return;
      // From the last record pulled, but not from long ago: a first listen would read the whole cloud again
      void readState(user.uid).then(state =>
        listenForChanges(user.uid, Math.max(state.cursor, Date.now() - PULL_OVERLAP_MS)),
      );
    });
  });
  for (const [key, store] of Object.entries(STORES) as unknown as [
    string,
    { subscribe: (listener: (state: object, prev: object) => void) => void },
  ][]) {
    store.subscribe((state, prev) => {
      if (!applying) {
        const removed = removedRecordIds(key, state, prev);
        if (removed.length > 0) {
          void loadDeleted().then(() => {
            for (const id of removed) deletedHere.add(id);
            return saveDeleted();
          });
        }
      }
      // A device-only setting (the Timeline's order) has nothing to send
      if (!applying && !onlyDeviceOnlyChange(key, state, prev)) syncSoon(BACKGROUND_STORES.has(key));
    });
  }
  // Web: the network came back after the app opened or ran without it
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.addEventListener('online', () => {
      const { user, lastSyncAt } = useCloudSyncStore.getState();
      if (!user || !shouldSyncOnReconnect({ dirty, lastSyncAt, now: Date.now() })) return;
      // Nothing changed here: only take what the other devices sent meanwhile
      if (!dirty) {
        void receiveNow();
        return;
      }
      if (changeTimer) clearTimeout(changeTimer);
      changeTimer = null;
      void syncNow();
    });
  }
  AppState.addEventListener('change', appState => {
    const { user, lastSyncAt } = useCloudSyncStore.getState();
    if (!user || !shouldSyncOnAppState(appState, { dirty, lastSyncAt, now: Date.now() })) return;
    // Coming back never uploads
    if (appState === 'active') {
      void receiveNow();
      return;
    }
    if (changeTimer) clearTimeout(changeTimer);
    changeTimer = null;
    void syncNow();
  });
}

export async function signIn(): Promise<void> {
  const user = await signInWithGoogle();
  if (user) useCloudSyncStore.setState({ user, authReady: true });
}

/** Signs out, keeping this device's data; the next sign-in merges with the cloud again */
export async function signOut(): Promise<void> {
  stopLiveUpdates();
  await signOutCloud();
  useCloudSyncStore.setState({ user: null, pending: false, lastSyncAt: null, lastResult: null, error: null });
}
