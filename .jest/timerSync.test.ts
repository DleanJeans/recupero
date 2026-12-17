import {
  applyToStore,
  hashText,
  joinStore,
  planSync,
  recordDocId,
  SYNCED_KEYS,
  type SyncRecord,
  splitStore,
} from '../src/utils/cloud-sync-records';
import { isOwnEcho } from '../src/utils/cloud-sync-schedule';
import {
  missingTimerFields,
  TIMER_STORE_KEY,
  timerStateFromSync,
  timerStateToSync,
} from '../src/utils/timer-sync-utils';

const KEY = TIMER_STORE_KEY;
const stored = (state: Record<string, unknown>) => JSON.stringify({ state, version: 0 });
const parse = (text: string | null) => JSON.parse(text ?? 'null').state as Record<string, unknown>;
const hashesOf = (records: SyncRecord[]) => Object.fromEntries(records.map(r => [recordDocId(r), hashText(r.data)]));

const idle = { parked: [] };
const running = (behaviorId: string, start: number, extra: Record<string, unknown> = {}) => ({
  lockedBehaviorId: behaviorId,
  startTimestamp: start,
  ...extra,
});

/** One device's side of a sync, returning what it sends and its stored text after */
function sync(storedText: string, cloud: SyncRecord[], lastHashes: Record<string, string>) {
  const plan = planSync(splitStore(KEY, storedText), cloud, lastHashes);
  const next = applyToStore(KEY, storedText, plan.apply) ?? storedText;
  return { plan, next };
}

describe('timer cloud sync', () => {
  it('syncs the Timer store', () => {
    expect(SYNCED_KEYS).toContain('recupero-timer');
  });

  it('cuts the open timer and parked timers into one record each and puts them back the same', () => {
    const text = stored({
      ...running('read', 1000, { initialNotes: 'Book', taskId: 't1' }),
      parked: [
        { lockedBehaviorId: 'walk', startTimestamp: 500 },
        { lockedBehaviorId: 'gym', pausedAt: 700 },
      ],
    });
    const records = splitStore(KEY, text);
    expect(records.map(r => r.id)).toEqual([
      'recupero-timer/sessions/read',
      'recupero-timer/sessions/walk',
      'recupero-timer/sessions/gym',
      'recupero-timer',
    ]);
    expect(parse(joinStore(records))).toEqual(parse(text));
    // Splitting again gives the same text, so nothing is sent twice
    const again = splitStore(KEY, joinStore(records));
    expect(hashesOf(again)).toEqual(hashesOf(records));
  });

  it('writes the same timer as the same text whether it is open or parked', () => {
    const open = timerStateToSync({ ...running('read', 1000, { initialNotes: 'x' }), parked: [] });
    const parked = timerStateToSync({
      parked: [{ initialNotes: 'x', startTimestamp: 1000, lockedBehaviorId: 'read' }],
    });
    expect(JSON.stringify((open.sessions as unknown[])[0])).toBe(JSON.stringify((parked.sessions as unknown[])[0]));
  });

  it('keeps a behavior only picked on the Timer screen out of the timers', () => {
    const synced = timerStateToSync({ lockedBehaviorId: 'read', parked: [] });
    expect(synced.sessions).toEqual([]);
    expect(synced.current).toBeUndefined();
    expect(timerStateFromSync(synced)).toEqual({ lockedBehaviorId: 'read', parked: [] });
  });

  it('shows a timer started on the phone as running on the web', () => {
    const phone = stored({ ...running('read', 1000), parked: [] });
    const web = stored(idle);
    const webFirst = sync(web, [], {});
    // The phone sends its timer
    const phoneSync = sync(phone, [], hashesOf(splitStore(KEY, stored(idle))));
    const cloud = phoneSync.plan.push.map(r => ({ ...r, serverAt: 1 }));
    expect(cloud.map(r => r.id)).toContain('recupero-timer/sessions/read');
    // The web, with no timer changes of its own, takes it
    const webNext = sync(webFirst.next, cloud, webFirst.plan.hashes);
    expect(parse(webNext.next)).toMatchObject({ lockedBehaviorId: 'read', startTimestamp: 1000, parked: [] });
    expect(webNext.plan.push).toEqual([]);
  });

  it('stops the timer on the other device when it is stopped and logged here', () => {
    const both = stored({ ...running('read', 1000), parked: [] });
    const lastHashes = hashesOf(splitStore(KEY, both));
    // The phone logs and resets its timer
    const phoneSync = sync(stored({ parked: [] }), [], lastHashes);
    const cloud = phoneSync.plan.push.map(r => ({ ...r, serverAt: 2 }));
    expect(cloud.find(r => r.id === 'recupero-timer/sessions/read')?.data).toBeNull();
    // The web clears it
    const webNext = sync(both, cloud, lastHashes);
    const state = parse(webNext.next);
    expect(state.startTimestamp).toBeUndefined();
    expect(state.lockedBehaviorId).toBeUndefined();
    expect(state.parked).toEqual([]);
    expect(missingTimerFields(state)).toMatchObject({ lockedBehaviorId: undefined, startTimestamp: undefined });
  });

  it('keeps both when one device starts a timer while the other stops a different one', () => {
    const before = stored({ ...running('read', 1000), parked: [] });
    const lastHashes = hashesOf(splitStore(KEY, before));
    // Web stops 'read'; phone starts 'walk' next to it ('read' moves to parked)
    const webSync = sync(stored({ parked: [] }), [], lastHashes);
    const cloud = webSync.plan.push.map(r => ({ ...r, serverAt: 3 }));
    const phone = stored({ ...running('walk', 2000), parked: [{ lockedBehaviorId: 'read', startTimestamp: 1000 }] });
    const phoneNext = sync(phone, cloud, lastHashes);
    const state = parse(phoneNext.next);
    expect(state).toMatchObject({ lockedBehaviorId: 'walk', startTimestamp: 2000, parked: [] });
  });

  it('a paused timer stays paused on the other device', () => {
    const before = stored({ ...running('read', 1000), parked: [] });
    const lastHashes = hashesOf(splitStore(KEY, before));
    const phoneSync = sync(stored({ lockedBehaviorId: 'read', pausedAt: 1500, parked: [] }), [], lastHashes);
    const cloud = phoneSync.plan.push.map(r => ({ ...r, serverAt: 4 }));
    const webNext = sync(before, cloud, lastHashes);
    const state = parse(webNext.next);
    expect(state).toMatchObject({ lockedBehaviorId: 'read', pausedAt: 1500 });
    expect(state.startTimestamp).toBeUndefined();
  });

  it('tells this device its own writes coming back from other devices changes', () => {
    expect(isOwnEcho(hashText('{"a":1}'), hashText('{"a":1}'))).toBe(true);
    expect(isOwnEcho(hashText('{"a":1}'), hashText('{"a":2}'))).toBe(false);
    expect(isOwnEcho(undefined, hashText('{"a":1}'))).toBe(false);
    expect(isOwnEcho('deleted', hashText(null))).toBe(true);
  });
});
