import type { AutoLogPlaces, BehaviorEntry } from '../src/types/behavior';
import type { SavedPlace } from '../src/types/cue';
import {
  closeStaleVisits,
  enterPlace,
  getAutoLogPlaceWatches,
  getPlaceVisitHint,
  getPlaceVisitNotifications,
  getPlaceVisitStatus,
  isVisitAlreadyLogged,
  leavePlace,
  listPlaceVisits,
  PLACE_VISIT_MAX_MS,
  type PlaceVisit,
} from '../src/utils/place-visit-utils';

const MIN = 60_000;
const T0 = new Date(2026, 11, 25, 19, 2).getTime();
const config: AutoLogPlaces = { placeIds: ['arena', 'cafe'], minStayMin: 10, gapMin: 15 };
const gaming = { id: 'gaming', name: 'Gaming', logs: [], autoLogPlaces: config } as unknown as BehaviorEntry;
const visit: PlaceVisit = { id: 'v', behaviorId: 'gaming', placeId: 'arena', enteredAt: T0 };
const status = (patch: Partial<PlaceVisit>, minutes: number, extra: Partial<AutoLogPlaces> = {}) =>
  getPlaceVisitStatus({ ...visit, ...patch }, { ...config, ...extra }, T0 + minutes * MIN);

describe('arriving and leaving', () => {
  it('starts a visit at any of the picked places only', () => {
    expect(enterPlace([], [gaming], 'cafe', T0)).toMatchObject([{ placeId: 'cafe', enteredAt: T0 }]);
    expect(enterPlace([], [gaming], 'gym', T0)).toEqual([]);
  });

  it('does not start a second visit on a repeated arrive event', () => {
    const visits = enterPlace([], [gaming], 'arena', T0);
    expect(enterPlace(visits, [gaming], 'arena', T0 + MIN)).toBe(visits);
  });

  it('carries on after a short trip out and starts over after a long one', () => {
    const left = leavePlace([visit], 'arena', T0 + 60 * MIN);
    expect(left[0].leftAt).toBe(T0 + 60 * MIN);
    const back = enterPlace(left, [gaming], 'arena', T0 + 70 * MIN);
    expect(back).toHaveLength(1);
    expect(back[0]).toMatchObject({ enteredAt: T0, leftAt: undefined });
    expect(enterPlace(left, [gaming], 'arena', T0 + 80 * MIN)).toHaveLength(2);
  });

  it('never starts a visit when only resuming', () => {
    const left = leavePlace([visit], 'arena', T0 + 60 * MIN);
    expect(enterPlace(left, [gaming], 'arena', T0 + 80 * MIN, { resumeOnly: true })).toHaveLength(1);
  });

  it('trusts a leave event over a guessed one', () => {
    const guessed = leavePlace([visit], 'arena', T0 + 60 * MIN, true);
    expect(guessed[0].unsure).toBe(true);
    expect(leavePlace(guessed, 'arena', T0 + 61 * MIN)[0].unsure).toBeUndefined();
  });

  it('closes a visit whose end was never heard, to ask about it', () => {
    const now = T0 + PLACE_VISIT_MAX_MS + MIN;
    expect(closeStaleVisits([visit], now)[0]).toMatchObject({ leftAt: T0 + PLACE_VISIT_MAX_MS, unsure: true });
  });
});

describe('getPlaceVisitStatus', () => {
  it('waits for the minimum stay, then counts', () => {
    expect(status({}, 9)).toBe('waiting');
    expect(status({}, 10)).toBe('counting');
    expect(status({ answer: 'skip' }, 30)).toBe('skipped');
  });

  it('logs only after the time a quick return is waited for', () => {
    const leftAt = T0 + 60 * MIN;
    expect(status({ leftAt }, 74)).toBe('away');
    expect(status({ leftAt }, 75)).toBe('log');
    expect(status({ leftAt }, 60, { gapMin: 0 })).toBe('log');
  });

  it('drops short and skipped visits', () => {
    expect(status({ leftAt: T0 + 6 * MIN }, 30)).toBe('drop');
    expect(status({ leftAt: T0 + 60 * MIN, answer: 'skip' }, 90)).toBe('drop');
  });

  it('asks when set to, or when the end is a guess, until answered', () => {
    const leftAt = T0 + 60 * MIN;
    expect(status({ leftAt }, 90, { ask: true })).toBe('asking');
    expect(status({ leftAt, unsure: true }, 90)).toBe('asking');
    expect(status({ leftAt, answer: 'log' }, 90, { ask: true })).toBe('log');
  });

  it('logs a visit ended by hand at once, however short', () => {
    expect(status({ leftAt: T0 + 3 * MIN, closed: true, answer: 'log' }, 3)).toBe('log');
  });

  it('undoes a logged visit', () => {
    expect(status({ leftAt: T0 + 60 * MIN, logId: 'l' }, 90)).toBe('logged');
    expect(status({ leftAt: T0 + 60 * MIN, logId: 'l', answer: 'skip' }, 90)).toBe('undo');
  });
});

describe('visits against logs, geofences and notifications', () => {
  it('sees time already logged by hand', () => {
    const left = { ...visit, leftAt: T0 + 60 * MIN };
    const timed = (from: number, to: number) => ({
      logs: [{ id: 'l', timestamp: T0 + from * MIN, endTimestamp: T0 + to * MIN }],
    });
    expect(isVisitAlreadyLogged(left, timed(5, 50))).toBe(true);
    expect(isVisitAlreadyLogged(left, timed(-60, 0))).toBe(false);
  });

  it('watches each place once', () => {
    const other = { ...gaming, id: 'b' };
    expect(getAutoLogPlaceWatches([gaming, other]).map(watch => watch.placeId)).toEqual(['arena', 'cafe']);
    expect(getAutoLogPlaceWatches([{ ...gaming, archivedAt: 1 }])).toEqual([]);
  });

  it('schedules the right notification', () => {
    const kinds = (patch: Partial<PlaceVisit>) =>
      getPlaceVisitNotifications([{ ...visit, ...patch }], [gaming]).map(({ kind, at }) => [kind, (at - T0) / MIN]);
    expect(kinds({})).toEqual([['started', 10]]);
    expect(kinds({ leftAt: T0 + 60 * MIN })).toEqual([['logged', 75]]);
    expect(kinds({ leftAt: T0 + 60 * MIN, unsure: true })).toEqual([['ask', 75]]);
    expect(kinds({ leftAt: T0 + 5 * MIN })).toEqual([]);
    expect(kinds({ answer: 'skip' })).toEqual([]);
  });
});

describe('what the app shows', () => {
  const arena = { id: 'arena', name: 'Cyber Arena' } as SavedPlace;

  it('lists unlogged visits of behaviours that are not hidden', () => {
    expect(listPlaceVisits([visit], [gaming], [arena], T0)).toMatchObject([{ status: 'waiting' }]);
    expect(listPlaceVisits([{ ...visit, logId: 'l' }], [gaming], [arena], T0)).toEqual([]);
    expect(listPlaceVisits([visit], [{ ...gaming, private: true }], [arena], T0, true)).toEqual([]);
  });

  it('says what happens next', () => {
    expect(getPlaceVisitHint(visit, config, 'Cyber Arena', 'waiting', T0)).toBe('Logs after 10 min here');
    expect(getPlaceVisitHint(visit, config, 'Cyber Arena', 'counting', T0)).toBe('Cyber Arena');
    const away = { ...visit, leftAt: T0 + 60 * MIN };
    expect(getPlaceVisitHint(away, config, 'Cyber Arena', 'away', T0 + 64 * MIN)).toBe('Away 4 min, ends after 15');
  });
});
