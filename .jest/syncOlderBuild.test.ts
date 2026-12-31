import {
  applyToStore,
  planSync,
  recordDocId,
  removedRecordIds,
  SYNCED_STORES,
  type SyncRecord,
  splitState,
} from '../src/utils/cloud-sync-records';

const KEY = 'recupero-people';
const lists = SYNCED_STORES as Record<string, readonly string[]>;
const current = lists[KEY];
/** The people lists a build from before the map cut into records */
const older = ['people', 'contacts'];
const item = (id: string) => ({ id, name: id });

interface Device {
  state: Record<string, unknown>;
  hashes: Record<string, string>;
  lists: readonly string[];
  seen: number;
  deleted: Set<string>;
}

const device = (own: readonly string[]): Device => ({
  state: { people: [], contacts: [], ties: [], groups: [], selfProfile: [] },
  hashes: {},
  lists: own,
  seen: 0,
  deleted: new Set(),
});

function cloudOf() {
  const records = new Map<string, { record: SyncRecord; at: number }>();
  let clock = 0;
  return (d: Device) => {
    // Each device cuts the store by the lists its own build knows
    lists[KEY] = d.lists;
    const pulled = [...records.values()].filter(v => v.at > d.seen).map(v => v.record);
    d.seen = clock;
    const plan = planSync(splitState(KEY, d.state, 0), pulled, d.hashes, d.deleted);
    const next = applyToStore(KEY, JSON.stringify({ state: d.state, version: 0 }), plan.apply);
    if (next) d.state = (JSON.parse(next) as { state: Record<string, unknown> }).state;
    for (const record of plan.push) records.set(recordDocId(record), { record, at: ++clock });
    d.hashes = plan.hashes;
    d.deleted = new Set();
    if (plan.lost) d.seen = 0;
    lists[KEY] = current;
  };
}

const add = (d: Device, list: string, id: string) => {
  d.state = { ...d.state, [list]: [...(d.state[list] as unknown[]), item(id)] };
};
const remove = (d: Device, list: string, id: string) => {
  const next = { ...d.state, [list]: (d.state[list] as { id: string }[]).filter(i => i.id !== id) };
  for (const record of removedRecordIds(KEY, next, d.state)) d.deleted.add(record);
  d.state = next;
};
const ids = (d: Device, list: string) => (d.state[list] as { id: string }[]).map(i => i.id).sort();

afterEach(() => {
  lists[KEY] = current;
});

describe('syncing beside an older build', () => {
  it('keeps the ties and groups it deletes without knowing them', () => {
    const sync = cloudOf();
    const phone = device(current);
    const stale = device(older);
    for (let i = 0; i < 3; i++) {
      add(phone, 'ties', `t${i}`);
      add(phone, 'groups', `g${i}`);
      sync(phone);
      sync(stale);
      sync(stale);
      // More added here before hearing back from the older build
      add(phone, 'ties', `u${i}`);
      sync(phone);
    }
    expect(ids(phone, 'ties')).toEqual(['t0', 't1', 't2', 'u0', 'u1', 'u2']);
    expect(ids(phone, 'groups')).toEqual(['g0', 'g1', 'g2']);
  });

  it('still takes a tie removed on an up to date device', () => {
    const sync = cloudOf();
    const phone = device(current);
    const web = device(current);
    add(phone, 'ties', 'a');
    add(phone, 'ties', 'b');
    sync(phone);
    sync(web);
    remove(web, 'ties', 'a');
    sync(web);
    sync(phone);
    expect(ids(phone, 'ties')).toEqual(['b']);
  });
});

describe('a copy that is behind what it last synced', () => {
  it('deletes nothing, and gets the missing items back', () => {
    const sync = cloudOf();
    const phone = device(current);
    const web = device(current);
    add(phone, 'ties', 'a');
    add(phone, 'people', 'p');
    sync(phone);
    sync(web);
    // A web tab left open writes its old people over the newer ones, keeping the newer sync state
    web.state = device(current).state;
    sync(web);
    sync(phone);
    sync(web);
    expect(ids(phone, 'ties')).toEqual(['a']);
    expect(ids(phone, 'people')).toEqual(['p']);
    expect(ids(web, 'ties')).toEqual(['a']);
    expect(ids(web, 'people')).toEqual(['p']);
  });

  it('cannot delete from another device without saying it was on purpose', () => {
    const phone = device(current);
    add(phone, 'ties', 'a');
    const records = splitState(KEY, phone.state, 0);
    const first = planSync(records, [], {});
    const tie = records.find(r => r.kind === 'item') as SyncRecord;
    const plan = planSync(records, [{ ...tie, data: null }], first.hashes);
    expect(plan.apply).toEqual([]);
    expect(plan.push.map(recordDocId)).toEqual([recordDocId(tie)]);
    const meant = planSync(records, [{ ...tie, data: null, intent: true }], first.hashes);
    expect(meant.apply.map(recordDocId)).toEqual([recordDocId(tie)]);
  });
});
