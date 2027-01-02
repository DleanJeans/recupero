import {
  applyToStore,
  changedItemKeys,
  docId,
  hashText,
  joinStore,
  keepUnchangedItems,
  localRecords,
  mergeRecord,
  mergeValues,
  onlyDeviceOnlyChange,
  parseDocId,
  planSync,
  receiveOnly,
  recordDocId,
  recordHash,
  type SyncRecord,
  splitState,
  splitStore,
} from '../src/utils/cloud-sync-records';
import { shouldSyncOnAppState } from '../src/utils/cloud-sync-schedule';
import { describeSyncIndicator, describeSyncStatus, getSyncIndicator } from '../src/utils/cloud-sync-status';

const KEY = 'recupero-behaviors';

const stored = (state: Record<string, unknown>, version = 8) => JSON.stringify({ state, version });

const behavior = (id: string, logs: { id: string; timestamp: number }[] = [], name = id) => ({ id, name, logs });

const hashesOf = (records: SyncRecord[]) => Object.fromEntries(records.map(r => [recordDocId(r), hashText(r.data)]));

describe('splitStore / joinStore', () => {
  it('cuts a store into one record per behavior and task plus a rest record, and puts it back the same', () => {
    const text = stored({
      behaviors: [behavior('b1'), behavior('b2')],
      tasks: [{ id: 't1', title: 'Laundry' }],
      categories: [],
    });
    const records = splitStore(KEY, text);
    expect(records.map(r => `${r.kind}:${r.id}`)).toEqual([
      'item:recupero-behaviors/behaviors/b1',
      'item:recupero-behaviors/behaviors/b2',
      'item:recupero-behaviors/tasks/t1',
      'rest:recupero-behaviors',
    ]);
    expect(JSON.parse(joinStore(records) ?? '')).toEqual(JSON.parse(text));
  });

  it('keeps a store without split lists (settings) as one rest record', () => {
    const records = splitStore('recupero-settings', stored({ timeFormat: '12h' }, 1));
    expect(records).toHaveLength(1);
    expect(records[0].kind).toBe('rest');
  });

  it('keeps a list whole when an item has no id', () => {
    const records = splitStore('recupero-cravings', stored({ cravings: [{ at: 1 }] }));
    expect(records).toHaveLength(1);
    expect(JSON.parse(records[0].data ?? '').state.cravings).toEqual([{ at: 1 }]);
  });

  it('puts items the order does not know yet at the end', () => {
    const records = splitStore(KEY, stored({ behaviors: [behavior('b1')] }));
    records.push({ kind: 'item', id: `${KEY}/behaviors/b9`, data: JSON.stringify(behavior('b9')) });
    const joined = JSON.parse(joinStore(records) ?? '');
    expect(joined.state.behaviors.map((b: { id: string }) => b.id)).toEqual(['b1', 'b9']);
  });
});

describe('doc ids', () => {
  it('turns slashes into %2F and back', () => {
    const id = docId('item', 'recupero-cues/places/a/b%c');
    expect(id).not.toContain('/');
    expect(parseDocId(id)).toEqual({ kind: 'item', id: 'recupero-cues/places/a/b%c' });
  });
});

describe('mergeValues', () => {
  it('keeps the logs added on both devices to the same behavior', () => {
    const local = behavior(
      'b1',
      [
        { id: 'l1', timestamp: 1 },
        { id: 'l2', timestamp: 2 },
      ],
      'Walk',
    );
    const remote = behavior(
      'b1',
      [
        { id: 'l1', timestamp: 1 },
        { id: 'l3', timestamp: 3 },
      ],
      'Walk outside',
    );
    const merged = mergeValues(local, remote) as ReturnType<typeof behavior>;
    expect(merged.logs.map(l => l.id)).toEqual(['l1', 'l2', 'l3']);
    // Anything else: this device's
    expect(merged.name).toBe('Walk');
  });
});

describe('planSync', () => {
  it('sends everything on the first sync when the cloud is empty', () => {
    const local = localRecords({ [KEY]: stored({ behaviors: [behavior('b1')] }) });
    const plan = planSync(local, [], {});
    expect(plan.apply).toEqual([]);
    expect(plan.push).toHaveLength(local.length);
  });

  it("takes the cloud's settings on a device's first sync, keeping both devices' behaviors", () => {
    const phone = localRecords({
      [KEY]: stored({ behaviors: [behavior('b1')] }),
      'recupero-settings': stored({ timeFormat: '12h' }, 1),
    });
    const web = localRecords({
      [KEY]: stored({ behaviors: [behavior('w1')] }),
      'recupero-settings': stored({ timeFormat: '24h' }, 1),
    });
    const plan = planSync(web, phone, {});
    const settings = applyToStore('recupero-settings', stored({ timeFormat: '24h' }, 1), plan.apply);
    expect(JSON.parse(settings ?? '').state.timeFormat).toBe('12h');
    const behaviors = applyToStore(KEY, stored({ behaviors: [behavior('w1')] }), plan.apply);
    expect(
      JSON.parse(behaviors ?? '')
        .state.behaviors.map((b: { id: string }) => b.id)
        .sort(),
    ).toEqual(['b1', 'w1']);
    // The merged rest record (and the web's own behavior) go up
    expect(plan.push.map(r => r.id)).toEqual(expect.arrayContaining([`${KEY}/behaviors/w1`, KEY]));
  });

  it('sends only what changed since the last sync', () => {
    const before = localRecords({ [KEY]: stored({ behaviors: [behavior('b1'), behavior('b2')] }) });
    const after = localRecords({
      [KEY]: stored({ behaviors: [behavior('b1', [{ id: 'l1', timestamp: 5 }]), behavior('b2')] }),
    });
    const plan = planSync(after, [], hashesOf(before));
    expect(plan.push.map(r => r.id)).toEqual([`${KEY}/behaviors/b1`]);
  });

  it("takes the cloud's change to a record this device didn't touch", () => {
    const before = localRecords({ [KEY]: stored({ behaviors: [behavior('b1')] }) });
    const remote = localRecords({ [KEY]: stored({ behaviors: [behavior('b1', [], 'Run')] }) }).filter(
      r => r.kind === 'item',
    );
    const plan = planSync(before, remote, hashesOf(before));
    expect(plan.apply).toEqual(remote);
    expect(plan.push).toEqual([]);
  });

  it('sends a delete for a behavior removed here', () => {
    const before = localRecords({ [KEY]: stored({ behaviors: [behavior('b1'), behavior('b2')] }) });
    const after = localRecords({ [KEY]: stored({ behaviors: [behavior('b1')] }) });
    const plan = planSync(after, [], hashesOf(before));
    expect(plan.push).toEqual(
      expect.arrayContaining([
        { kind: 'item', id: `${KEY}/behaviors/b2`, data: null },
        expect.objectContaining({ kind: 'rest', id: KEY }),
      ]),
    );
  });

  it('sends the delete of an ongoing craving instead of taking back the copy this device sent last sync', () => {
    const CRAVINGS = 'recupero-cravings';
    const craving = { id: 'c1', behaviorId: 'b1', startedAt: 1, rideMs: 600_000, ratings: [] };
    const before = localRecords({ [CRAVINGS]: stored({ cravings: [craving] }, 3) });
    const after = localRecords({ [CRAVINGS]: stored({ cravings: [] }, 3) });
    // The next pull gets back what the last sync pushed, since its server time is after the cursor
    const plan = planSync(after, before, hashesOf(before));
    expect(plan.apply).toEqual([]);
    expect(plan.push).toEqual(
      expect.arrayContaining([
        { kind: 'item', id: `${CRAVINGS}/cravings/c1`, data: null },
        expect.objectContaining({ kind: 'rest', id: CRAVINGS }),
      ]),
    );
    expect(plan.hashes[recordDocId({ kind: 'item', id: `${CRAVINGS}/cravings/c1`, data: null })]).toBe('deleted');
  });

  it('keeps an edit here over the copy this device sent last sync', () => {
    const before = localRecords({ [KEY]: stored({ behaviors: [behavior('b1', [{ id: 'l1', timestamp: 5 }])] }) });
    const after = localRecords({ [KEY]: stored({ behaviors: [behavior('b1')] }) });
    const plan = planSync(after, before, hashesOf(before));
    expect(plan.apply).toEqual([]);
    expect(plan.push.map(r => r.id)).toContain(`${KEY}/behaviors/b1`);
  });

  it('applying a deleted behavior removes it from the store', () => {
    const text = stored({ behaviors: [behavior('b1'), behavior('b2')] });
    const next = applyToStore(KEY, text, [{ kind: 'item', id: `${KEY}/behaviors/b2`, data: null }]);
    expect(JSON.parse(next ?? '').state.behaviors.map((b: { id: string }) => b.id)).toEqual(['b1']);
  });
});

describe('receiveOnly (coming back to the app, REC-172)', () => {
  const text = (logIds: string[], ...more: string[]) =>
    stored({
      behaviors: [
        behavior(
          'b1',
          logIds.map(id => ({ id, timestamp: 5 })),
        ),
        ...more.map(id => behavior(id)),
      ],
    });
  const records = (logIds: string[], ...more: string[]) => localRecords({ [KEY]: text(logIds, ...more) });
  const b1 = `${KEY}/behaviors/b1`;
  const receive = (local: SyncRecord[], cloud: SyncRecord[], last: Record<string, string>) =>
    receiveOnly(planSync(local, cloud, last), cloud, last);
  const logIdsOf = (r: SyncRecord | undefined) =>
    (JSON.parse(r?.data ?? '{}') as { logs: { id: string }[] }).logs.map(log => log.id).sort();

  it('sends nothing, and the next full sync still sends what was changed or deleted here', () => {
    const before = records(['l1'], 'b2');
    const after = records(['l1', 'l2']);
    const received = receive(after, [], hashesOf(before));
    expect(received.push).toEqual([]);
    expect(received.hashes).toEqual(hashesOf(before));
    const next = planSync(after, [], received.hashes);
    expect(next.push.map(r => r.id)).toEqual(expect.arrayContaining([b1, `${KEY}/behaviors/b2`]));
    expect(next.push.find(r => r.id === `${KEY}/behaviors/b2`)?.data).toBeNull();
  });

  it("takes another device's changes, and they don't count as changes to send", () => {
    const before = records(['l1']);
    const cloud = records(['l1', 'phone']);
    const received = receive(before, cloud, hashesOf(before));
    expect(logIdsOf(received.apply.find(r => r.id === b1))).toEqual(['l1', 'phone']);
    expect(planSync(cloud, [], received.hashes).push).toEqual([]);
  });

  it('keeps both sides when both changed, and sends the merge with the next full sync', () => {
    const before = records(['l1']);
    const here = records(['l1', 'web']);
    const received = receive(here, records(['l1', 'phone']), hashesOf(before));
    const merged = received.apply.find(r => r.id === b1);
    expect(logIdsOf(merged)).toEqual(['l1', 'phone', 'web']);
    const next = planSync(
      here.map(r => (r.id === b1 && merged ? merged : r)),
      [],
      received.hashes,
    );
    expect(logIdsOf(next.push.find(r => r.id === b1))).toEqual(['l1', 'phone', 'web']);
  });

  it("doesn't bring back a log deleted after receiving, when the next pull repeats the cloud's copy", () => {
    const before = records(['l1']);
    const cloud = records(['l1', 'phone']);
    const received = receive(records(['l1', 'web']), cloud, hashesOf(before));
    // The phone's log is deleted here before anything was sent
    const plan = planSync(records(['l1', 'web']), cloud, received.hashes);
    expect(plan.apply).toEqual([]);
    expect(logIdsOf(plan.push.find(r => r.id === b1))).toEqual(['l1', 'web']);
  });
});

describe('the same Fitbit sleep from two devices (REC-193)', () => {
  const night = { timestamp: 10, endTimestamp: 90, externalId: 'sleep/1', sleep: { asleepMinutes: 1 } };
  const fitbit = (id: string) => ({ id, ...night, source: 'google-health' });
  const record = (logs: { id: string; timestamp: number }[]) =>
    localRecords({ [KEY]: stored({ behaviors: [behavior('sleep', logs)] }) }).find(
      r => r.id === `${KEY}/behaviors/sleep`,
    ) as SyncRecord;
  const mergedLogs = (here: { id: string; timestamp: number }[], cloud: { id: string; timestamp: number }[]) =>
    JSON.parse(mergeRecord(record(here), record(cloud)).data ?? '{}').logs;

  it("keeps one log, the cloud's", () => {
    expect(mergedLogs([fitbit('iphone')], [fitbit('android')])).toEqual([fitbit('android')]);
  });

  it('keeps a log made by hand, with its own times', () => {
    const byHand = { id: 'hand', ...night, timestamp: 20 };
    expect(mergedLogs([byHand], [fitbit('android')])).toEqual([byHand]);
    expect(mergedLogs([fitbit('iphone')], [byHand])).toEqual([byHand]);
  });

  it('keeps both halves of a log split on one device', () => {
    const halves = [fitbit('a'), { ...fitbit('b'), timestamp: 50 }];
    expect(mergedLogs(halves, [fitbit('a')]).map((log: { id: string }) => log.id)).toEqual(['a', 'b']);
  });
});

describe('shouldSyncOnAppState', () => {
  const now = 1_000_000_000;
  it('sends waiting changes when the app goes away', () => {
    expect(shouldSyncOnAppState('background', { dirty: true, lastSyncAt: now, now })).toBe(true);
    expect(shouldSyncOnAppState('background', { dirty: false, lastSyncAt: now, now })).toBe(false);
  });
  it('syncs on coming back only after 5 minutes', () => {
    expect(shouldSyncOnAppState('active', { dirty: false, lastSyncAt: now - 60_000, now })).toBe(false);
    expect(shouldSyncOnAppState('active', { dirty: false, lastSyncAt: now - 6 * 60_000, now })).toBe(true);
  });
});

describe('describeSyncStatus', () => {
  const base = { syncing: false, progress: null, lastSyncAt: null, lastResult: null, error: null };
  const clock = () => '3:42 PM';
  it('shows progress, errors and the last sync', () => {
    expect(
      describeSyncStatus({ ...base, syncing: true, progress: { phase: 'downloading', done: 1, total: 4 } }, clock),
    ).toBe('Downloading 25%');
    expect(describeSyncStatus({ ...base, error: 'offline' }, clock)).toBe('Sync failed: offline');
    expect(describeSyncStatus({ ...base, lastSyncAt: 1, lastResult: { received: 2, sent: 0 } }, clock)).toBe(
      'Synced at 3:42 PM · 2 in, 0 out',
    );
    expect(describeSyncStatus(base, clock)).toBe('Not synced yet');
  });
});

describe('getSyncIndicator', () => {
  const now = 1_000_000;
  const base = { signedIn: true, pending: false, syncing: false, error: null, lastSyncAt: null };
  it('hides when signed out or nothing happened', () => {
    expect(getSyncIndicator({ ...base, signedIn: false, syncing: true }, now)).toBe('hidden');
    expect(getSyncIndicator(base, now)).toBe('hidden');
  });
  it('shows waiting after a change, then syncing, then failed', () => {
    expect(getSyncIndicator({ ...base, pending: true }, now)).toBe('waiting');
    expect(getSyncIndicator({ ...base, pending: true, syncing: true }, now)).toBe('syncing');
    expect(getSyncIndicator({ ...base, pending: true, error: 'offline' }, now)).toBe('failed');
  });
  it('shows the check for 2 seconds in the header, and keeps it in the sidebar', () => {
    expect(getSyncIndicator({ ...base, lastSyncAt: now - 1_000 }, now)).toBe('synced');
    expect(getSyncIndicator({ ...base, lastSyncAt: now - 3_000 }, now)).toBe('hidden');
    expect(getSyncIndicator({ ...base, lastSyncAt: now - 3_000 }, now, true)).toBe('synced');
  });
  it('words the sidebar status', () => {
    const clock = () => '12:54 AM';
    expect(describeSyncIndicator('synced', now - 5_000, now, clock)).toBe('Synced just now');
    expect(describeSyncIndicator('synced', now - 120_000, now, clock)).toBe('Synced at 12:54 AM');
    expect(describeSyncIndicator('waiting', null, now, clock)).toBe('Changes waiting…');
  });
});

describe('device-only settings (Timeline order)', () => {
  const SETTINGS = 'recupero-settings';
  const restOf = (records: SyncRecord[]) => JSON.parse(records.find(r => r.kind === 'rest')?.data ?? '{}');

  it('flipping the Timeline order alone is not a change to sync', () => {
    const prev = { timeFormat: '12h', timelineNewestFirst: false };
    expect(onlyDeviceOnlyChange(SETTINGS, { ...prev, timelineNewestFirst: true }, prev)).toBe(true);
    expect(onlyDeviceOnlyChange(SETTINGS, { ...prev, timeFormat: '24h' }, prev)).toBe(false);
    expect(onlyDeviceOnlyChange(SETTINGS, { timeFormat: '24h', timelineNewestFirst: true }, prev)).toBe(false);
    expect(onlyDeviceOnlyChange(SETTINGS, prev, prev)).toBe(false);
    expect(onlyDeviceOnlyChange(KEY, { a: 2 }, { a: 1 }), 'other stores always sync').toBe(false);
  });

  it('leaves the Timeline order out of the synced settings record', () => {
    const flipped = splitStore(SETTINGS, stored({ timeFormat: '12h', timelineNewestFirst: true }, 1));
    const notFlipped = splitStore(SETTINGS, stored({ timeFormat: '12h', timelineNewestFirst: false }, 1));
    expect(restOf(flipped).state).toEqual({ timeFormat: '12h' });
    // Same record either way, so a flip leaves nothing to send
    expect(hashText(flipped[0].data)).toBe(hashText(notFlipped[0].data));
  });

  it("keeps this device's order when another device's settings come in, even from an older app", () => {
    const phone = localRecords({ [SETTINGS]: stored({ timeFormat: '12h', timelineNewestFirst: true }, 1) });
    const lastHashes = hashesOf(phone);
    // An older web build still sends the order, along with a real settings change
    const web: SyncRecord[] = [
      {
        kind: 'rest',
        id: SETTINGS,
        data: JSON.stringify({ version: 1, state: { timeFormat: '24h', timelineNewestFirst: false }, order: {} }),
      },
    ];
    const plan = planSync(phone, web, lastHashes);
    const next = JSON.parse(
      applyToStore(SETTINGS, stored({ timeFormat: '12h', timelineNewestFirst: true }, 1), plan.apply) ?? '{}',
    );
    expect(next.state).toEqual({ timeFormat: '24h', timelineNewestFirst: true });
    expect(plan.push).toHaveLength(0);
  });

  it('an older copy that differs only in the order is no change at all', () => {
    const phone = localRecords({ [SETTINGS]: stored({ timeFormat: '12h', timelineNewestFirst: true }, 1) });
    const old: SyncRecord[] = [
      {
        kind: 'rest',
        id: SETTINGS,
        data: JSON.stringify({ version: 1, state: { timeFormat: '12h', timelineNewestFirst: false }, order: {} }),
      },
    ];
    const plan = planSync(phone, old, hashesOf(phone));
    expect(plan.apply).toHaveLength(0);
    expect(plan.push).toHaveLength(0);
  });
});

describe('splitState with a text cache (REC-89)', () => {
  it('gives the same records as the stored text', () => {
    const state = { behaviors: [behavior('b1', [{ id: 'l1', timestamp: 5 }])], tasks: [], categories: [] };
    const cache = new WeakMap();
    const fromState = splitState(KEY, state, 8, cache);
    const fromText = splitStore(KEY, stored(state));
    expect(fromState.map(r => [r.id, r.data])).toEqual(fromText.map(r => [r.id, r.data]));
    for (const r of fromState) expect(recordHash(r)).toBe(hashText(r.data));
  });

  it('reuses the text of an item that is the same object', () => {
    const b1 = behavior('b1');
    const cache = new WeakMap();
    const first = splitState(KEY, { behaviors: [b1] }, 8, cache);
    const second = splitState(KEY, { behaviors: [b1] }, 8, cache);
    expect(second[0].data).toBe(first[0].data);
    const changed = splitState(KEY, { behaviors: [{ ...b1, name: 'Walk' }] }, 8, cache);
    expect(JSON.parse(changed[0].data ?? '').name).toBe('Walk');
    expect(changed[0].hash).toBe(hashText(changed[0].data));
  });

  it('drops a stale hash when a merge changes the text', () => {
    const [mine] = splitState(KEY, { behaviors: [behavior('b1', [{ id: 'a', timestamp: 1 }])] }, 8, new WeakMap());
    const [theirs] = splitStore(KEY, stored({ behaviors: [behavior('b1', [{ id: 'b', timestamp: 2 }])] }));
    const merged = mergeRecord(mine, theirs);
    expect(recordHash(merged)).toBe(hashText(merged.data));
  });
});

describe('keepUnchangedItems (REC-89)', () => {
  it('keeps unchanged items and the list itself as the same objects', () => {
    const b1 = behavior('b1');
    const b2 = behavior('b2');
    const before = { behaviors: [b1, b2], tasks: [{ id: 't1', title: 'A' }] };
    const next = {
      behaviors: [behavior('b1'), behavior('b2')],
      tasks: [{ id: 't1', title: 'B' }],
    };
    const result = keepUnchangedItems(KEY, next, before, new Set(['tasks/t1']));
    expect(result.behaviors).toBe(before.behaviors);
    expect((result.tasks as { title: string }[])[0].title).toBe('B');
  });

  it('takes the new object for a changed item and keeps the others', () => {
    const b1 = behavior('b1');
    const b2 = behavior('b2');
    const newB2 = behavior('b2', [{ id: 'l', timestamp: 1 }]);
    const result = keepUnchangedItems(
      KEY,
      { behaviors: [behavior('b1'), newB2, behavior('b3')] },
      { behaviors: [b1, b2] },
      new Set(['behaviors/b2', 'behaviors/b3']),
    );
    const list = result.behaviors as unknown[];
    expect(list[0]).toBe(b1);
    expect(list[1]).toBe(newB2);
    expect(list).toHaveLength(3);
  });

  it('lists changed items for one store only', () => {
    const keys = changedItemKeys(KEY, [
      { kind: 'item', id: `${KEY}/behaviors/b1`, data: '{}' },
      { kind: 'item', id: 'recupero-cues/cues/c1', data: '{}' },
      { kind: 'rest', id: KEY, data: '{}' },
    ]);
    expect([...keys]).toEqual(['behaviors/b1']);
  });
});
