import {
  applyToStore,
  hashText,
  planSync,
  recordDocId,
  type SyncRecord,
  splitStore,
} from '../src/utils/cloud-sync-records';
import { reconcileDeadlockAccount } from '../src/utils/deadlock-account-utils';

const SETTINGS = 'recupero-settings';
const BEHAVIORS = 'recupero-behaviors';

const stored = (state: Record<string, unknown>) => JSON.stringify({ state, version: 0 });
const hashesOf = (records: SyncRecord[]) => Object.fromEntries(records.map(r => [recordDocId(r), hashText(r.data)]));
const stateOf = (records: SyncRecord[]) => JSON.parse(records[0].data ?? '').state;

describe('reconcileDeadlockAccount', () => {
  it('publishes an id saved before it synced', () => {
    expect(reconcileDeadlockAccount({ accountId: '111' }, undefined)).toEqual({ publish: { id: '111', at: 0 } });
  });

  it('publishes nothing from a device that never had one, so it cannot wipe another', () => {
    expect(reconcileDeadlockAccount({}, undefined)).toEqual({});
    expect(reconcileDeadlockAccount({}, { id: '111', at: 0 })).toEqual({ adopt: { id: '111', at: 0 } });
  });

  it('takes the newer of two ids, and the synced one on a tie', () => {
    expect(reconcileDeadlockAccount({ accountId: '222' }, { id: '111', at: 0 })).toEqual({
      adopt: { id: '111', at: 0 },
    });
    expect(reconcileDeadlockAccount({ accountId: '222', accountAt: 5 }, { id: '111', at: 0 })).toEqual({
      publish: { id: '222', at: 5 },
    });
    expect(reconcileDeadlockAccount({ accountId: '222', accountAt: 5 }, { id: '111', at: 9 })).toEqual({
      adopt: { id: '111', at: 9 },
    });
  });

  it('carries a removal to the other devices', () => {
    expect(reconcileDeadlockAccount({ accountAt: 9 }, { id: '111', at: 0 })).toEqual({ publish: { id: '', at: 9 } });
    expect(reconcileDeadlockAccount({ accountId: '111' }, { id: '', at: 9 })).toEqual({ adopt: { id: '', at: 9 } });
  });

  it('does nothing when both already agree', () => {
    expect(reconcileDeadlockAccount({ accountId: '111' }, { id: '111', at: 0 })).toEqual({});
    expect(reconcileDeadlockAccount({ accountAt: 9 }, { id: '', at: 9 })).toEqual({});
  });
});

describe('Deadlock account in Cloud sync', () => {
  const before = { timeFormat: '12h' };
  const lastHashes = hashesOf(splitStore(SETTINGS, stored(before)));
  const cloud = (state: Record<string, unknown>) =>
    splitStore(SETTINGS, stored(state)).map(r => ({ ...r, serverAt: 1 }));

  it.each([
    ['this device', 9, 5, '222'],
    ['the cloud', 5, 9, '111'],
  ])('keeps the id set last when %s is newer', (_who, mineAt, theirsAt, expected) => {
    const local = splitStore(SETTINGS, stored({ ...before, deadlockAccount: { id: '222', at: mineAt } }));
    const plan = planSync(local, cloud({ ...before, deadlockAccount: { id: '111', at: theirsAt } }), lastHashes);
    const result = plan.apply.length > 0 ? plan.apply : plan.push;
    expect(stateOf(result).deadlockAccount.id).toBe(expected);
  });

  it('keeps the id when a device without one syncs its own settings change', () => {
    const local = splitStore(SETTINGS, stored({ timeFormat: '24h' }));
    const plan = planSync(local, cloud({ ...before, deadlockAccount: { id: '111', at: 5 } }), lastHashes);
    expect(stateOf(plan.push).deadlockAccount).toEqual({ id: '111', at: 5 });
  });

  it('keeps one log when two devices each logged the same match', () => {
    const log = (id: string, extra: object = {}) => ({ id, timestamp: 1, externalId: 'deadlock:7', ...extra });
    const behaviors = (logs: object[]) => stored({ behaviors: [{ id: 'b1', logs }], tasks: [], categories: [] });
    const local = splitStore(BEHAVIORS, behaviors([log('mine', { cues: ['c1'] })]));
    const remote = splitStore(BEHAVIORS, behaviors([log('theirs'), { id: 'other', timestamp: 2 }]));
    const plan = planSync(
      local,
      remote.map(r => ({ ...r, serverAt: 1 })),
      hashesOf(splitStore(BEHAVIORS, behaviors([]))),
    );
    const next = JSON.parse(applyToStore(BEHAVIORS, behaviors([log('mine', { cues: ['c1'] })]), plan.apply) ?? '');
    expect(next.state.behaviors[0].logs).toEqual([log('theirs', { cues: ['c1'] }), { id: 'other', timestamp: 2 }]);
  });
});
