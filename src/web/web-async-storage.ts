// AsyncStorage for the web version, kept in IndexedDB instead of localStorage. localStorage holds only
// about 5 MB, less than years of behavior logs. metro.config.js points web imports of
// @react-native-async-storage/async-storage here. (Same approach as Lyricsionary's web version.)
//
// Everything is read into memory once, so reads are instant like on the phone; writes go to IndexedDB
// in the background, in order. Only one tab does either (one-tab.ts).

import { claimTab, guardsTabs, TAB_ID } from './one-tab';

const DB_NAME = 'recupero';
const STORE = 'keyvalue';
/** The key naming the tab that may write (one-tab.ts), not part of the app's data */
const OWNER = 'recupero-tab-owner';

let cache: Map<string, string> | null = null;
let ready: Promise<Map<string, string>> | null = null;
let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

function readAll(db: IDBDatabase): Promise<Map<string, string>> {
  return new Promise((resolve, reject) => {
    const map = new Map<string, string>();
    const request = db.transaction(STORE, 'readonly').objectStore(STORE).openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return resolve(map);
      if (cursor.key !== OWNER) map.set(String(cursor.key), String(cursor.value));
      cursor.continue();
    };
    request.onerror = () => reject(request.error);
  });
}

let writeQueue: Promise<void> = Promise.resolve();

/** Writes (value) or deletes (null) keys in IndexedDB, after the writes before them */
function write(changes: [string, string | null][]): Promise<void> {
  const run = async () => {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      const apply = () => {
        for (const [key, value] of changes) {
          if (value === null) store.delete(key);
          else store.put(value, key);
        }
      };
      if (guardsTabs() && changes[0]?.[0] !== OWNER) {
        // Checked in the same transaction: a tab that slept through another taking over saves nothing
        const owner = store.get(OWNER);
        owner.onsuccess = () => {
          if (owner.result === undefined || owner.result === TAB_ID) apply();
          else window.location.reload();
        };
      } else apply();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  };
  writeQueue = writeQueue.then(run, run);
  return writeQueue;
}

function load(): Promise<Map<string, string>> {
  if (cache) return Promise.resolve(cache);
  ready ??= (async () => {
    await claimTab();
    let map: Map<string, string>;
    try {
      // Marked before reading, so nothing an older tab saves afterwards is missed
      if (guardsTabs()) await write([[OWNER, TAB_ID]]);
      map = await readAll(await openDb());
    } catch (e) {
      console.warn('IndexedDB is not available: saved data lasts only until the page closes', e);
      map = new Map();
      dbPromise = Promise.reject(e);
      dbPromise.catch(() => {});
    }
    cache = map;
    return map;
  })();
  return ready;
}

type Callback<T = void> = (error?: Error | null, result?: T) => void;

const AsyncStorage = {
  async getItem(key: string, callback?: Callback<string | null>): Promise<string | null> {
    const value = (await load()).get(key) ?? null;
    callback?.(null, value);
    return value;
  },
  async setItem(key: string, value: string, callback?: Callback): Promise<void> {
    (await load()).set(key, value);
    await write([[key, value]]);
    callback?.(null);
  },
  async removeItem(key: string, callback?: Callback): Promise<void> {
    (await load()).delete(key);
    await write([[key, null]]);
    callback?.(null);
  },
  async mergeItem(key: string, value: string, callback?: Callback): Promise<void> {
    const map = await load();
    const old = map.get(key);
    const merged = old ? JSON.stringify({ ...JSON.parse(old), ...JSON.parse(value) }) : value;
    map.set(key, merged);
    await write([[key, merged]]);
    callback?.(null);
  },
  async clear(callback?: Callback): Promise<void> {
    const map = await load();
    const keys = [...map.keys()];
    map.clear();
    await write(keys.map(key => [key, null]));
    callback?.(null);
  },
  async getAllKeys(callback?: Callback<readonly string[]>): Promise<readonly string[]> {
    const keys = [...(await load()).keys()];
    callback?.(null, keys);
    return keys;
  },
  async multiGet(
    keys: readonly string[],
    callback?: Callback<readonly [string, string | null][]>,
  ): Promise<readonly [string, string | null][]> {
    const map = await load();
    const result = keys.map(key => [key, map.get(key) ?? null] as [string, string | null]);
    callback?.(null, result);
    return result;
  },
  async multiSet(pairs: readonly (readonly [string, string])[], callback?: Callback): Promise<void> {
    const map = await load();
    for (const [key, value] of pairs) map.set(key, value);
    await write(pairs.map(([key, value]) => [key, value]));
    callback?.(null);
  },
  async multiRemove(keys: readonly string[], callback?: Callback): Promise<void> {
    const map = await load();
    for (const key of keys) map.delete(key);
    await write(keys.map(key => [key, null]));
    callback?.(null);
  },
  async multiMerge(pairs: readonly (readonly [string, string])[], callback?: Callback): Promise<void> {
    for (const [key, value] of pairs) await AsyncStorage.mergeItem(key, value);
    callback?.(null);
  },
  flushGetRequests() {},
};

export default AsyncStorage;
