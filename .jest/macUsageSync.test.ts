import type { BehaviorEntry } from '../src/types/behavior';

vi.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: vi.fn(async () => null), setItem: vi.fn(async () => undefined), removeItem: vi.fn() },
}));

const h = vi.hoisted(() => ({ onMac: null as ((snapshot: unknown) => void) | null, sync: vi.fn() }));
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn(async () => ({ data: () => undefined })),
  onSnapshot: (_query: unknown, next: (snapshot: unknown) => void) => {
    h.onMac = next;
    return () => {};
  },
  query: vi.fn(),
  setDoc: vi.fn(async () => undefined),
  where: vi.fn(),
}));
vi.mock('../src/utils/firebase-app', () => ({ firestore: () => ({}) }));
vi.mock('../src/utils/cloud-sync', () => ({ syncNow: h.sync }));

import { useBehaviorStore } from '../src/store/behavior-store';
import { useCloudSyncStore } from '../src/store/cloud-sync-store';
import { hashText, planSync, type SyncRecord } from '../src/utils/cloud-sync-records';
import { startMacUsageSync } from '../src/utils/mac-usage-sync';

const MIN = 60_000;
const NOW = Date.now();
const at = (minutesAgo: number) => NOW - minutesAgo * MIN;
const log = (id: string, start: number, end: number) => ({
  id,
  timestamp: at(start),
  endTimestamp: at(end),
  metadata: {},
  source: 'mac-app',
});
const ID = 'recupero-behaviors/behaviors/b';
const record = (b: unknown): SyncRecord => ({ kind: 'item', id: ID, data: JSON.stringify(b) });
const here = () => useBehaviorStore.getState().behaviors[0];

/** One sync against a cloud that holds `cloud`, by the real merge rules */
function syncWith(cloud: { behavior: unknown; lastHash: string }) {
  useCloudSyncStore.setState({ syncing: true });
  const plan = planSync([record(here())], [record(cloud.behavior)], {
    [`item~${ID.replace(/\//g, '%2F')}`]: cloud.lastHash,
  });
  for (const r of plan.apply) useBehaviorStore.setState({ behaviors: [JSON.parse(r.data as string)] });
  for (const r of plan.push) cloud.behavior = JSON.parse(r.data as string);
  cloud.lastHash = hashText(JSON.stringify(here()));
  useCloudSyncStore.setState({ syncing: false });
}

describe('Mac time arriving on a device that was asleep (REC-104)', () => {
  it('keeps a delete and an edit made on another device meanwhile', () => {
    const base = {
      id: 'b',
      name: 'Claude',
      lastTimestamp: at(100),
      autoTrackMacApp: { bundleId: 'claude', label: 'Claude', syncedUntil: at(100) },
    };
    const old = { ...base, logs: [log('mac-1', 200, 180), log('mac-2', 160, 100)] };
    const edited = { ...base, logs: [log('mac-2', 160, 130)] };
    useBehaviorStore.setState({ behaviors: [old] as unknown as BehaviorEntry[] });
    const cloud = { behavior: old as unknown, lastHash: hashText(JSON.stringify(old)) };
    h.sync.mockImplementation(async () => syncWith(cloud));

    const stop = startMacUsageSync();
    useCloudSyncStore.setState({ user: { uid: 'u' } as never });
    syncWith(cloud);
    // Asleep: the phone deletes mac-1 and shortens mac-2. On waking, the Mac's new time gets here first.
    cloud.behavior = edited;
    const block = { id: 'mac-3', app: 'claude', start: at(20), end: at(5) };
    h.onMac?.({ docs: [{ data: () => ({ kind: 'day', data: JSON.stringify([block]) }) }] });
    syncWith(cloud);
    syncWith(cloud);
    stop();

    expect(here().logs.map(l => [l.id, l.endTimestamp])).toEqual([
      ['mac-2', at(130)],
      ['mac-3', at(5)],
    ]);
    expect(cloud.behavior).toEqual(here());
  });
});
