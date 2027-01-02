import type { LogEntry } from '../types/behavior';
import type { SyncedDeadlockAccount } from '../types/deadlock';
import type { JournalPage } from '../types/journal';
import { newerDeadlockAccount } from './deadlock-account-utils';
import { mergeJournalPages } from './journal-utils';
import { mergeSyncedLevels } from './level-up-utils';
import { TIMER_STORE_KEY, timerStateFromSync, timerStateToSync } from './timer-sync-utils';

/**
 * Cloud sync works on records, the same way as Lyricsionary's. Each synced store (a zustand `persist` key
 * in AsyncStorage) is cut into records: one per item of its big lists (each behavior, task, cue, mood log,
 * person...) and one "rest" record with everything else and the order of those lists. A record changed
 * here since the last sync is one whose text no longer has the hash the last sync saw, so a sync sends
 * only what changed and a log added on the phone doesn't clash with a task edited on the web.
 */

export type RecordKind = 'item' | 'rest';

export interface SyncRecord {
  kind: RecordKind;
  /** 'rest': the storage key. 'item': `<storage key>/<list>/<item id>` */
  id: string;
  /** The record's JSON text, null for a deleted one */
  data: string | null;
  /** `hashText(data)`, when already worked out (an unchanged item keeps it from sync to sync) */
  hash?: string;
  /** On a delete: someone removed the item, so it isn't just missing from a copy that is behind */
  intent?: boolean;
}

/** The record's hash, worked out only when it isn't already known */
export const recordHash = (r: SyncRecord): string => r.hash ?? hashText(r.data);

/**
 * Each item's JSON text and hash, by the item object. Store updates replace only the items they change, so
 * between two syncs nearly every item is the same object and its text is not built again.
 */
export type ItemTextCache = WeakMap<object, { data: string; hash: string }>;

/** A record as the cloud has it */
export interface RemoteRecord extends SyncRecord {
  /** When the cloud got it, in ms, to ask only for what changed since */
  serverAt: number;
}

/**
 * The stores that sync, by storage key, with the lists that sync item by item (every item has a string
 * `id`). What's only about this device stays out: the away report, the level-up popup queue,
 * drafts, patch note ticks, the Google Health sign-in and Deadlock match progress (their logs sync as behavior
 * logs, and the Deadlock account id is in the settings).
 */
export const SYNCED_STORES: Record<string, readonly string[]> = {
  // The first two go up first, so another device has them before the logs they are about.
  // Wake-up XP bonus settings: they change every log's XP, so both devices need the same ones to agree on ranks
  'recupero-wake-bonus': [],
  // Each behavior's level as last seen, so a rank up shown on one device isn't shown again on another
  'recupero-level-up': [],
  'recupero-behaviors': ['behaviors', 'tasks', 'categories'],
  'recupero-cues': [
    'cues',
    'places',
    'removedPlaces',
    'moodLogs',
    'bodyLogs',
    'activity',
    'customMoods',
    'customSensations',
  ],
  'recupero-cravings': ['cravings', 'urgeCheckIns'],
  'recupero-needs': ['checkIns', 'customNeeds'],
  'recupero-people': ['people', 'selfProfile', 'contacts', 'ties', 'groups'],
  // Matched chat and project names, and the time in chats with matched people (REC-102)
  'recupero-name-tracking': ['links', 'chatTimes'],
  'recupero-tidiness': ['rooms', 'spots', 'marks'],
  'recupero-shop': ['items', 'purchases'],
  'recupero-inventory': ['items', 'changes'],
  'recupero-dashboards': ['dashboards'],
  'recupero-checklists': ['checklists'],
  // Guided routines; the run's summary on screen stays on the phone that ran it
  'recupero-guided-routines': ['routines'],
  'recupero-projects': ['projects'],
  'recupero-identities': ['identities'],
  // The Parts map, and who showed up, one record per day
  'recupero-parts': ['parts', 'days'],
  // Behaviors lined up after a log, so one done or skipped here is gone there too
  'recupero-up-next': ['items'],
  // One record per day's page
  'recupero-journal': ['pages'],
  'recupero-settings': [],
  'recupero-adenosine': [],
  // Sidebar openings and time per screen, day and device
  'recupero-screen-use': ['days'],
  // Cardio minutes go up per day, from the phone's Fitbit sync (the sign-in itself stays on the phone)
  'recupero-health-bars': ['cardioDays'],
  'recupero-checkin': [],
  'recupero-sunlight': [],
  'recupero-measurements': ['entries', 'customDefs'],
  // Running, paused and parked timers, one record per timer (timer-sync-utils.ts)
  [TIMER_STORE_KEY]: ['sessions'],
  // Copies of phone-only icon pictures for the web and iPhone, one record each (synced-image-utils.ts)
  'recupero-synced-images': ['images'],
  // The phone's launcher app list for the web's icon picker (synced-apps-utils.ts), one record per app
  'recupero-synced-apps': ['apps'],
  // Sidebar order, sections and options, so the phone and the web match
  'recupero-sidebar': [],
};

export const SYNCED_KEYS = Object.keys(SYNCED_STORES);

/**
 * Fields of a synced store that stay on this device: how this screen is laid out here, not data. Changing
 * one doesn't start a sync, isn't sent, and a copy another device sent before is ignored.
 */
export const DEVICE_ONLY_FIELDS: Record<string, readonly string[]> = {
  // Routines Timeline order (Now on top or at the bottom), and the screen this device starts on
  'recupero-settings': ['timelineNewestFirst', 'startScreen'],
  // Whether the sidebar is slid in, and which size ☰ opens on a phone
  'recupero-sidebar': ['open', 'phoneView'],
  'recupero-guided-routines': ['lastResult'],
  // Meetings with a part that were paused here
  'recupero-parts': ['drafts'],
  // Which apps this phone reads, and names not to log: only matched names leave the phone
  'recupero-name-tracking': ['apps', 'ignored', 'syncedUntil'],
  // The last sleep this screen's graph played
  'recupero-adenosine': ['seenSleepEnd'],
  // Each device writes its own records under its own id
  'recupero-screen-use': ['deviceId'],
  // The dashboard on screen
  'recupero-dashboards': ['activeId'],
  // Only the levels sync: the XP, the dialogs waiting and the wake-up bonus key are this device's
  'recupero-level-up': ['seen', 'queue', 'wakeRuleKey'],
};

/** True when a store change touched only fields that stay on this device, so there's nothing to sync */
export function onlyDeviceOnlyChange(key: string, state: object, prev: object): boolean {
  const deviceOnly = DEVICE_ONLY_FIELDS[key];
  if (!deviceOnly) return false;
  const next = state as Record<string, unknown>;
  const before = prev as Record<string, unknown>;
  const changed = new Set([...Object.keys(next), ...Object.keys(before)].filter(f => next[f] !== before[f]));
  return changed.size > 0 && [...changed].every(f => deviceOnly.includes(f));
}

/** A rest record without the fields that stay on each device (an older app version still sends them) */
export function withoutDeviceOnly(r: SyncRecord): SyncRecord {
  const deviceOnly = r.kind === 'rest' ? DEVICE_ONLY_FIELDS[r.id] : undefined;
  if (!deviceOnly || r.data === null) return r;
  try {
    const rest = JSON.parse(r.data) as RestData;
    if (!deviceOnly.some(f => f in (rest.state ?? {}))) return r;
    const state = { ...rest.state };
    for (const f of deviceOnly) delete state[f];
    return { ...r, data: JSON.stringify({ ...rest, state }), hash: undefined };
  } catch {
    return r;
  }
}

/** The rest record of a store: its state without the split lists, the order of those lists, and its version */
interface RestData {
  version?: number;
  state: Record<string, unknown>;
  order: Record<string, string[]>;
}

type Item = { id: string } & Record<string, unknown>;

const isItem = (value: unknown): value is Item =>
  typeof value === 'object' && value !== null && typeof (value as { id?: unknown }).id === 'string';

const itemId = (key: string, list: string, id: string) => `${key}/${list}/${id}`;

/** Firestore document ids can't have a slash */
export const docId = (kind: RecordKind, id: string) => `${kind}~${id.replace(/%/g, '%25').replace(/\//g, '%2F')}`;
export const recordDocId = (r: SyncRecord) => docId(r.kind, r.id);
export const parseDocId = (doc: string): { kind: RecordKind; id: string } => {
  const [kind, ...rest] = doc.split('~');
  return { kind: kind as RecordKind, id: rest.join('~').replace(/%2F/g, '/').replace(/%25/g, '%') };
};

/** A short hash of a record's text (FNV-1a), to tell whether it changed since the last sync */
export function hashText(text: string | null): string {
  if (text === null) return 'deleted';
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ c, 0x5bd1e995);
  }
  return `${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}:${text.length}`;
}

/** Stores whose state is reshaped to sync (their own state has no list of items with ids) */
const toSyncShape = (key: string, state: Record<string, unknown>) =>
  key === TIMER_STORE_KEY ? timerStateToSync(state) : state;
const fromSyncShape = (key: string, state: Record<string, unknown>) =>
  key === TIMER_STORE_KEY ? timerStateFromSync(state) : state;

/** Cuts one store's stored text (zustand's `{ state, version }`) into its records */
export function splitStore(key: string, stored: string | null): SyncRecord[] {
  if (stored === null) return [];
  let parsed: { state?: Record<string, unknown>; version?: number };
  try {
    parsed = JSON.parse(stored);
  } catch {
    return [];
  }
  return splitState(key, parsed.state ?? {}, parsed.version);
}

/**
 * Cuts one store's state into its records, the same records `splitStore` gives for its stored text. With a
 * cache, an item that is the same object as at the last sync reuses its text and hash.
 */
export function splitState(
  key: string,
  storeState: Record<string, unknown>,
  version: number | undefined,
  cache?: ItemTextCache,
): SyncRecord[] {
  const state = toSyncShape(key, { ...storeState });
  for (const field of DEVICE_ONLY_FIELDS[key] ?? []) delete state[field];
  const order: Record<string, string[]> = {};
  const records: SyncRecord[] = [];
  for (const list of SYNCED_STORES[key] ?? []) {
    const items = state[list];
    // A list with an item without an id stays whole in the rest record
    if (!Array.isArray(items) || !items.every(isItem)) continue;
    delete state[list];
    order[list] = items.map(item => item.id);
    for (const item of items) {
      const id = itemId(key, list, item.id);
      if (!cache) {
        records.push({ kind: 'item', id, data: JSON.stringify(item) });
        continue;
      }
      let text = cache.get(item);
      if (!text) {
        const data = JSON.stringify(item);
        text = { data, hash: hashText(data) };
        cache.set(item, text);
      }
      records.push({ kind: 'item', id, data: text.data, hash: text.hash });
    }
  }
  const rest: RestData = { version, state, order };
  records.push({ kind: 'rest', id: key, data: JSON.stringify(rest) });
  return records;
}

/** Every record this device has, from the stored text of each synced store */
export function localRecords(stored: Record<string, string | null>): SyncRecord[] {
  return Object.entries(stored).flatMap(([key, value]) => splitStore(key, value));
}

/** Which store a record belongs to */
export const recordStoreKey = (r: SyncRecord) => (r.kind === 'rest' ? r.id : r.id.split('/')[0]);

/**
 * Puts a store's records back together into zustand's stored text. Lists follow the order in the rest
 * record; items it doesn't name yet (added on another device since) go at the end.
 */
export function joinStore(records: SyncRecord[]): string | null {
  const restRecord = records.find(r => r.kind === 'rest' && r.data !== null);
  if (!restRecord?.data) return null;
  const rest = JSON.parse(restRecord.data) as RestData;
  const state: Record<string, unknown> = { ...rest.state };
  const lists = new Map<string, Map<string, Item>>();
  for (const r of records) {
    if (r.kind !== 'item' || r.data === null) continue;
    const [, list] = r.id.split('/');
    const item = JSON.parse(r.data) as Item;
    if (!lists.has(list)) lists.set(list, new Map());
    lists.get(list)?.set(item.id, item);
  }
  const listNames = new Set([...Object.keys(rest.order ?? {}), ...lists.keys()]);
  for (const list of listNames) {
    const byId = lists.get(list) ?? new Map<string, Item>();
    const ordered: Item[] = [];
    for (const id of rest.order?.[list] ?? []) {
      const item = byId.get(id);
      if (item) {
        ordered.push(item);
        byId.delete(id);
      }
    }
    state[list] = [...ordered, ...byId.values()];
  }
  return JSON.stringify({ state: fromSyncShape(restRecord.id, state), version: rest.version });
}

/**
 * Two versions of the same value, both changed since the last sync: this device's, with any list of
 * items with ids taken as the items of both (an item in both merged the same way). A log added on each
 * device keeps both logs; for anything else, this device's value wins.
 */
export function mergeValues(local: unknown, remote: unknown): unknown {
  if (Array.isArray(local) && Array.isArray(remote) && local.every(isItem) && remote.every(isItem)) {
    const remoteById = new Map(remote.map(item => [item.id, item]));
    const merged: unknown[] = local.map(item => {
      const other = remoteById.get(item.id);
      remoteById.delete(item.id);
      return other ? mergeValues(item, other) : item;
    });
    return [...merged, ...remoteById.values()];
  }
  if (
    typeof local === 'object' &&
    local !== null &&
    !Array.isArray(local) &&
    typeof remote === 'object' &&
    remote !== null &&
    !Array.isArray(remote)
  ) {
    const merged: Record<string, unknown> = { ...(local as Record<string, unknown>) };
    for (const [key, value] of Object.entries(remote as Record<string, unknown>)) {
      merged[key] = key in merged ? mergeValues(merged[key], value) : value;
    }
    return merged;
  }
  return local;
}

/**
 * One log per Deadlock match or Fitbit sleep: two devices that each fetched it before syncing made their own, with
 * their own ids. The cloud's is kept, with whatever only the other one has. A log made by hand keeps its times.
 * Two on the same device are a log split in two, and both stay.
 */
function oneLogPerImport(logs: LogEntry[], localLogs: LogEntry[], cloudLogs: LogEntry[]): LogEntry[] {
  const localIds = new Set(localLogs.map(log => log.id));
  const cloudIds = new Set(cloudLogs.map(log => log.id));
  const onSameDevice = (a: LogEntry, b: LogEntry) =>
    (localIds.has(a.id) && localIds.has(b.id)) || (cloudIds.has(a.id) && cloudIds.has(b.id));
  const byImport = new Map<string, number>();
  const result: LogEntry[] = [];
  for (const log of logs) {
    const imported = log.externalId;
    const at = imported ? byImport.get(imported) : undefined;
    if (at === undefined || onSameDevice(log, result[at])) {
      if (imported) byImport.set(imported, result.length);
      result.push(log);
      continue;
    }
    const byHand = (log.source == null) !== (result[at].source == null);
    const keepsNew = byHand ? log.source == null : cloudIds.has(log.id);
    const [kept, other] = keepsNew ? [log, result[at]] : [result[at], log];
    result[at] = { ...(mergeValues(kept, other) as LogEntry), id: kept.id, source: kept.source };
  }
  return result;
}

/**
 * The record to keep when both this device and the cloud changed it since the last sync. On a device's
 * first sync the cloud's settings win (a new web tab's defaults shouldn't replace the phone's settings);
 * lists still keep the items of both.
 */
export function mergeRecord(local: SyncRecord, remote: SyncRecord, preferRemote = false): SyncRecord {
  // An edit beats a delete
  if (local.data === null) return remote;
  if (remote.data === null) return local;
  try {
    const [mine, theirs] = [JSON.parse(local.data), JSON.parse(remote.data)];
    // A page written on two devices keeps what both wrote, instead of this device's text winning
    if (local.id.startsWith('recupero-journal/pages/')) {
      const page = mergeJournalPages(mine as JournalPage, theirs as JournalPage);
      return { ...local, data: JSON.stringify(page), hash: undefined };
    }
    const merged = (preferRemote ? mergeValues(theirs, mine) : mergeValues(mine, theirs)) as Record<string, unknown>;
    if (local.id.startsWith('recupero-behaviors/behaviors/') && Array.isArray(merged.logs)) {
      const logsOf = (side: unknown) => (side as { logs?: LogEntry[] }).logs ?? [];
      merged.logs = oneLogPerImport(merged.logs as LogEntry[], logsOf(mine), logsOf(theirs));
    }
    if (local.kind === 'rest') {
      // The older of the two store versions, so the app migrates the merge from it
      merged.version = Math.min((mine as RestData).version ?? 0, (theirs as RestData).version ?? 0);
      // Each list's order: the winning side's, then items only the other side has
      const [first, second] = (preferRemote ? [theirs, mine] : [mine, theirs]) as RestData[];
      const order: Record<string, string[]> = { ...second.order, ...first.order };
      for (const [list, ids] of Object.entries(second.order ?? {})) {
        const seen = new Set(order[list]);
        order[list] = [...order[list], ...ids.filter(id => !seen.has(id))];
      }
      merged.order = order;
      // The Deadlock account: whichever was set or removed last
      if (local.id === 'recupero-settings') {
        const account = newerDeadlockAccount(
          (mine as RestData).state?.deadlockAccount as SyncedDeadlockAccount | undefined,
          (theirs as RestData).state?.deadlockAccount as SyncedDeadlockAccount | undefined,
        );
        if (account) merged.state = { ...(merged.state as Record<string, unknown>), deadlockAccount: account };
      }
      // Rank ups seen: the higher level of the two, so neither device shows one the other already showed
      // (or the newer of the two, so a rank lost to decay stays lost until it is earned back)
      if (local.id === 'recupero-level-up')
        merged.state = {
          ...(merged.state as Record<string, unknown>),
          ...mergeSyncedLevels((mine as RestData).state ?? {}, (theirs as RestData).state ?? {}),
        };
    }
    return { ...local, data: JSON.stringify(merged), hash: undefined };
  } catch {
    return local;
  }
}

/**
 * A build older than a list (people ties before the map) keeps the whole list in its rest record. It's taken out,
 * so it can't replace the items here.
 */
export function withoutWholeLists(r: SyncRecord): SyncRecord {
  if (r.kind !== 'rest' || r.data === null) return r;
  try {
    const rest = JSON.parse(r.data) as RestData;
    const state = { ...rest.state };
    let found = false;
    for (const list of SYNCED_STORES[r.id] ?? []) {
      const items = state[list];
      // A list with an item without an id stays whole in any build
      if (!Array.isArray(items) || !items.every(isItem)) continue;
      delete state[list];
      found = true;
    }
    return found ? { ...r, data: JSON.stringify({ ...rest, state }), hash: undefined } : r;
  } catch {
    return r;
  }
}

/**
 * Stores whose items are only deleted when someone deleted them (REC-159). Elsewhere an item missing here counts as
 * deleted here, but a web tab left open, or an older build, can be behind what it last synced, and that took people
 * and ties off every device.
 */
export const DELETE_ONLY_ON_PURPOSE = new Set(['recupero-people']);

const isProtected = (kind: RecordKind, id: string) => kind === 'item' && DELETE_ONLY_ON_PURPOSE.has(id.split('/')[0]);

/** The records of the items a change to a protected store removed, by document id */
export function removedRecordIds(key: string, state: object, prev: object): string[] {
  if (!DELETE_ONLY_ON_PURPOSE.has(key)) return [];
  const removed: string[] = [];
  for (const list of SYNCED_STORES[key] ?? []) {
    const items = (state as Record<string, unknown>)[list];
    const before = (prev as Record<string, unknown>)[list];
    if (items === before || !Array.isArray(items) || !Array.isArray(before)) continue;
    const kept = new Set(items.filter(isItem).map(item => item.id));
    for (const item of before.filter(isItem))
      if (!kept.has(item.id)) removed.push(docId('item', itemId(key, list, item.id)));
  }
  return removed;
}

export interface SyncPlan {
  /** Records to change on this device, to the cloud's or a merge */
  apply: SyncRecord[];
  /** Records to send to the cloud: changed here, merged, or deleted here (data null) */
  push: SyncRecord[];
  /** The hash of every record once the sync is done, by document id */
  hashes: Record<string, string>;
  /** Protected items went missing here without being deleted: a full pull brings them back */
  lost: boolean;
}

/**
 * What one sync does, from this device's records, what the cloud changed since the last pull, and the
 * hashes the last sync saw. With no hashes (the first sync on a device) every record counts as changed
 * here, so whatever both sides have is merged and nothing is lost. (Lyricsionary's planSync.)
 */
export function planSync(
  local: SyncRecord[],
  cloud: SyncRecord[],
  lastHashes: Record<string, string>,
  deletedHere: ReadonlySet<string> = new Set(),
): SyncPlan {
  const remote = cloud.map(withoutWholeLists).map(withoutDeviceOnly);
  const localById = new Map(local.map(r => [recordDocId(r), r]));
  const hashes: Record<string, string> = { ...lastHashes };
  const apply: SyncRecord[] = [];
  const final = new Map(localById);
  // Records the cloud already has as they are, which don't need sending
  const settled = new Set<string>();
  // A device that never synced takes the cloud's side in a clash
  const firstSync = Object.keys(lastHashes).length === 0;

  for (const r of remote) {
    const id = recordDocId(r);
    const remoteHash = hashText(r.data);
    const mine = localById.get(id) ?? { kind: r.kind, id: r.id, data: null };
    const myHash = recordHash(mine);
    if (myHash === remoteHash) {
      settled.add(id);
      hashes[id] = remoteHash;
      continue;
    }
    // A delete nobody asked for, from a copy that is behind: keep the item and send it back
    if (r.data === null && mine.data !== null && !r.intent && isProtected(r.kind, r.id)) {
      hashes[id] = remoteHash;
      continue;
    }
    // The cloud's copy is the one the last sync saw: a pull gets back what this device sent last time (its
    // server time is after the cursor) and what the pull overlap repeats. That's no change from the cloud,
    // so this device's change, such as a deleted craving, goes up instead of the old copy coming back.
    if (lastHashes[id] !== undefined && lastHashes[id] === remoteHash) continue;
    const changedHere = (lastHashes[id] ?? 'deleted') !== myHash;
    const keep = changedHere ? mergeRecord(mine, r, firstSync) : r;
    if (hashText(keep.data) !== myHash) {
      apply.push(keep);
      if (keep.data === null) final.delete(id);
      else final.set(id, keep);
    }
    if (hashText(keep.data) === remoteHash) {
      settled.add(id);
      hashes[id] = remoteHash;
    }
  }

  const push: SyncRecord[] = [];
  for (const [id, r] of final) {
    const hash = recordHash(r);
    if (!settled.has(id) && hashes[id] !== hash) push.push(r);
    hashes[id] = hash;
  }
  // Deleted here since the last sync
  let lost = false;
  for (const id of Object.keys(lastHashes)) {
    if (final.has(id) || settled.has(id) || lastHashes[id] === 'deleted') continue;
    const record = parseDocId(id);
    const guarded = isProtected(record.kind, record.id);
    if (guarded && !deletedHere.has(id)) {
      delete hashes[id];
      lost = true;
      continue;
    }
    push.push({ ...record, data: null, ...(guarded ? { intent: true } : {}) });
    hashes[id] = 'deleted';
  }
  return { apply, push, hashes, lost };
}

/**
 * The same sync, for one that only receives (coming back to the app): the cloud's changes are still taken,
 * nothing is sent, and what this device has not sent yet still counts as changed here, so the next full sync
 * sends it. For what the cloud sent, its copy becomes the one last seen, so a pull that repeats it doesn't
 * merge it again and undo something done here since, such as a deleted log.
 */
export function receiveOnly(plan: SyncPlan, cloud: SyncRecord[], lastHashes: Record<string, string>): SyncPlan {
  const hashes = { ...lastHashes };
  // Items that went missing here are forgotten, as in a full sync, so the next pull brings them back
  for (const id of Object.keys(lastHashes)) if (!(id in plan.hashes)) delete hashes[id];
  for (const r of cloud.map(withoutWholeLists).map(withoutDeviceOnly)) hashes[recordDocId(r)] = hashText(r.data);
  return { ...plan, push: [], hashes };
}

/**
 * A store's stored text after a sync: this device's records with the changes the sync applies. Null when
 * the sync left the store as it was.
 */
export function applyToStore(key: string, stored: string | null, changes: SyncRecord[]): string | null {
  const mine = changes.filter(r => recordStoreKey(r) === key);
  if (mine.length === 0) return null;
  const byId = new Map(splitStore(key, stored).map(r => [recordDocId(r), r]));
  for (const r of mine) byId.set(recordDocId(r), withoutDeviceOnly(r));
  const joined = joinStore([...byId.values()]);
  return joined === null ? null : withDeviceOnlyFrom(key, joined, stored);
}

/** Puts this device's own values of its device-only fields back into a store's stored text */
function withDeviceOnlyFrom(key: string, joined: string, stored: string | null): string {
  const deviceOnly = DEVICE_ONLY_FIELDS[key];
  if (!deviceOnly || stored === null) return joined;
  try {
    const here = (JSON.parse(stored) as { state?: Record<string, unknown> }).state ?? {};
    const next = JSON.parse(joined) as { state: Record<string, unknown>; version?: number };
    for (const f of deviceOnly) if (f in here) next.state[f] = here[f];
    return JSON.stringify(next);
  } catch {
    return joined;
  }
}

/** `<list>/<item id>` of every item record of one store that a sync changes */
export function changedItemKeys(key: string, records: SyncRecord[]): Set<string> {
  const changed = new Set<string>();
  const prefix = `${key}/`;
  for (const r of records) {
    if (r.kind === 'item' && r.id.startsWith(prefix)) changed.add(r.id.slice(prefix.length));
  }
  return changed;
}

/**
 * A store's state after a sync, with every item the sync didn't change put back as the object it was before, and a
 * list left as the same array when none of its items changed. Read back from storage, every item would be a new
 * object, so every memoised card and cached XP total would be worked out again although nothing changed.
 */
export function keepUnchangedItems(
  key: string,
  next: Record<string, unknown>,
  before: Record<string, unknown>,
  changed: ReadonlySet<string>,
): Record<string, unknown> {
  let result = next;
  for (const list of SYNCED_STORES[key] ?? []) {
    const items = next[list];
    const old = before?.[list];
    if (!Array.isArray(items) || !Array.isArray(old) || !items.every(isItem) || !old.every(isItem)) continue;
    const oldById = new Map(old.map(item => [item.id, item]));
    let sameArray = items.length === old.length;
    const kept = items.map((item, index) => {
      const previous = oldById.get(item.id);
      const use = previous && !changed.has(`${list}/${item.id}`) ? previous : item;
      if (use !== old[index]) sameArray = false;
      return use;
    });
    if (result === next) result = { ...next };
    result[list] = sameArray ? old : kept;
  }
  return result;
}
