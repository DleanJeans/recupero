import { useCloudSyncStore } from '../src/store/cloud-sync-store';
import { useSettingsStore } from '../src/store/settings-store';
import { startCloudSync } from '../src/utils/cloud-sync';

const app = vi.hoisted(() => ({ change: [] as ((state: string) => void)[] }));
const cloud = vi.hoisted(() => ({ writes: [] as string[], pulls: 0 }));

vi.mock('@react-native-async-storage/async-storage', () => {
  const items = new Map<string, string>();
  return {
    default: {
      getItem: async (key: string) => items.get(key) ?? null,
      setItem: async (key: string, value: string) => void items.set(key, value),
      removeItem: async (key: string) => void items.delete(key),
      multiGet: async (keys: string[]) => keys.map(key => [key, items.get(key) ?? null]),
    },
  };
});
vi.mock('react-native', () => ({
  AppState: {
    currentState: 'active',
    addEventListener: (_: string, listener: (state: string) => void) => {
      app.change.push(listener);
      return { remove: () => {} };
    },
  },
  Platform: { OS: 'android', select: (options: Record<string, unknown>) => options.android ?? options.default },
}));
vi.mock('firebase/firestore', () => ({
  collection: () => ({}),
  doc: (...path: unknown[]) => String(path.at(-1)),
  query: () => ({}),
  where: () => ({}),
  orderBy: () => ({}),
  limit: () => ({}),
  startAfter: () => ({}),
  serverTimestamp: () => 0,
  Timestamp: class {
    static fromMillis = () => ({});
  },
  getCountFromServer: async () => ({ data: () => ({ count: 0 }) }),
  getDocs: async () => {
    cloud.pulls++;
    return { docs: [] };
  },
  onSnapshot: () => () => {},
  writeBatch: () => {
    const ids: string[] = [];
    return { set: (id: string) => ids.push(id), commit: async () => void cloud.writes.push(...ids) };
  },
}));
vi.mock('../src/utils/firebase-app', () => ({ firestore: () => ({}) }));
vi.mock('../src/utils/cloud-auth', () => ({
  canSignIn: true,
  onCloudUser: (callback: (user: { uid: string }) => void) => callback({ uid: 'me' }),
  signInWithGoogle: async () => null,
  signInWithIdToken: async () => null,
  signOutCloud: async () => {},
}));
vi.mock('../src/utils/google-health-sync', () => ({ setGoogleSignInListener: () => {} }));
vi.mock('../src/utils/synced-images', () => ({ collectSyncedImages: async () => {} }));
vi.mock('../src/utils/synced-apps', () => ({ collectSyncedApps: async () => {} }));

const settle = () => vi.advanceTimersByTimeAsync(100);
const appState = async (state: string) => {
  for (const listener of app.change) listener(state);
  await settle();
};

describe('coming back to the app (REC-172)', () => {
  it('only downloads, and what waits goes up when the app goes away', async () => {
    vi.useFakeTimers();
    startCloudSync();
    await settle();
    expect(useCloudSyncStore.getState().lastSyncAt).not.toBeNull();

    // A change that is still waiting its few seconds when the app is left and opened again
    cloud.writes.length = 0;
    useSettingsStore.setState({ dayCutoffHour: 5 });
    const pulls = cloud.pulls;
    await appState('active');
    expect(cloud.pulls).toBeGreaterThan(pulls);
    expect(cloud.writes).toEqual([]);
    expect(useCloudSyncStore.getState().pending).toBe(true);

    await appState('background');
    expect(cloud.writes).toContain('rest~recupero-settings');
    expect(useCloudSyncStore.getState().pending).toBe(false);
    vi.useRealTimers();
  });
});
