import type { NeedConfig } from '../src/types/need';
import {
  getHomeStayEntries,
  getHomeStays,
  getPeopleHomeIds,
  type HomeStay,
  withHomeStays,
} from '../src/utils/home-stay-utils';
import { computeNeedSnapshots, type NeedLevelInput } from '../src/utils/need-level-utils';
import { DEFAULT_NEED_CONFIGS, getDecayPerHour, type NeedEvent, simulateNeed } from '../src/utils/need-utils';

const MIN = 60_000;
const HOUR = 60 * MIN;
const T0 = new Date(2027, 0, 2, 10).getTime();
const config: NeedConfig = DEFAULT_NEED_CONFIGS.social;
const decay = getDecayPerHour(config);
const place = { id: 'flat', name: 'Old flat' };
const ana = { placeId: 'flat' };
const stayAt = (fromH: number, toH: number, patch: Partial<HomeStay> = {}): HomeStay => ({
  placeId: 'flat',
  placeName: 'Old flat',
  start: T0 + fromH * HOUR,
  end: T0 + toH * HOUR,
  ongoing: false,
  ...patch,
});
const checkIn = (atH: number, level: number): NeedEvent => ({
  ts: T0 + atH * HOUR,
  kind: 'set',
  level,
  checkIn: true,
  logId: 'c',
});
const levelAt = (events: NeedEvent[], stays: HomeStay[], hours: number, need: NeedConfig = config) => {
  const all = withHomeStays('social', need, events, stays, 0);
  return simulateNeed(all, decay, T0 + hours * HOUR, need.pausedRanges).level;
};

describe('whose homes count', () => {
  it('takes the places people live at, without the deceased or an unlinked home', () => {
    const people = [ana, { placeId: 'flat' }, { placeId: 'farm', deceased: true }, { placeId: '' }, {}];
    expect([...getPeopleHomeIds(people)]).toEqual(['flat']);
  });

  it('keeps stays at those places only, from when the feature started', () => {
    const stays = [
      { placeId: 'flat', start: T0, end: T0 + 2 * HOUR, ongoing: false },
      { placeId: 'gym', start: T0 + 3 * HOUR, end: T0 + 4 * HOUR, ongoing: false },
      { placeId: 'flat', start: T0 + 5 * HOUR, end: T0 + 6 * HOUR, ongoing: true },
    ];
    expect(getHomeStays(stays, [ana], [place], T0 + HOUR)).toEqual([
      { placeId: 'flat', placeName: 'Old flat', start: T0 + HOUR, end: T0 + 2 * HOUR, ongoing: false },
      { placeId: 'flat', placeName: 'Old flat', start: T0 + 5 * HOUR, end: T0 + 6 * HOUR, ongoing: true },
    ]);
    expect(getHomeStays(stays, [{ placeId: 'flat', deceased: true }], [place], T0)).toEqual([]);
    expect(getHomeStays(stays, [ana], [place], T0 + 7 * HOUR)).toEqual([]);
  });
});

describe('Social at someone’s home', () => {
  it('climbs 12.5 points an hour, less the usual fall', () => {
    const level = levelAt([checkIn(0, 20)], [stayAt(0, 4)], 4);
    expect(level).toBeCloseTo(20 + 4 * 12.5 - 4 * decay, 0);
  });

  it('stops climbing once you leave, and never passes 100', () => {
    const left = levelAt([checkIn(0, 20)], [stayAt(0, 2)], 2) ?? 0;
    expect(levelAt([checkIn(0, 20)], [stayAt(0, 2)], 5)).toBeCloseTo(left - 3 * decay, 1);
    expect(levelAt([checkIn(0, 90)], [stayAt(0, 30)], 30)).toBeCloseTo(100, 0);
  });

  it('a check-in halfway sets the level, and only the time after it adds to it', () => {
    const level = levelAt([checkIn(0, 20), checkIn(3.5, 30)], [stayAt(0, 4.5)], 4.5);
    expect(level).toBeCloseTo(30 + 12.5 - decay, 0);
  });

  it('a contact logged there counts on top', () => {
    const contact: NeedEvent = { ts: T0 + HOUR, kind: 'add', amount: 30, logId: 'u', update: true };
    const level = levelAt([checkIn(0, 10), contact], [stayAt(0, 2)], 2);
    expect(level).toBeCloseTo(10 + 30 + 25 - 2 * decay, 0);
  });

  it('adds nothing while Social is paused, and nothing to other needs', () => {
    const paused = { ...config, pausedRanges: [{ start: T0 + HOUR, end: T0 + 3 * HOUR }] };
    expect(levelAt([checkIn(0, 20)], [stayAt(0, 4)], 4, paused)).toBeCloseTo(20 + 25 - 2 * decay, 0);
    const events = [checkIn(0, 20)];
    expect(withHomeStays('fun', config, events, [stayAt(0, 4)], 0)).toBe(events);
  });

  it('shows where it is filling from while you are there', () => {
    const input = {
      behaviors: [],
      categories: [],
      configs: DEFAULT_NEED_CONFIGS,
      checkIns: [{ id: 'c', needId: 'social', ts: T0, level: 50, source: 'tap' }],
      parkedTimers: [],
      tidySpots: [],
      tidyMarks: [],
    } as unknown as NeedLevelInput;
    const social = (homeStays: HomeStay[]) =>
      computeNeedSnapshots({ ...input, homeStays }, T0 + 2 * HOUR).find(need => need.id === 'social');
    const there = social([stayAt(0, 2, { ongoing: true })]);
    expect(there).toMatchObject({ stayPlaceName: 'Old flat', timerBehaviorNames: undefined });
    expect(there?.level).toBeGreaterThan(70);
    expect(there?.timerFullInMs).toBeGreaterThan(0);
    expect(social([stayAt(0, 1)])).toMatchObject({ stayPlaceName: undefined, timerFullInMs: undefined });
  });
});

describe('getHomeStayEntries', () => {
  it('lists a stay once with what it gave, joining a GPS blip and leaving out a minute there', () => {
    const entries = getHomeStayEntries([stayAt(0, 1), stayAt(1 + 1 / 60, 2), stayAt(5, 5 + 1 / 60)]);
    expect(entries).toEqual([
      {
        logId: `stay:flat:${T0}`,
        placeName: 'Old flat',
        ts: T0 + 2 * HOUR,
        startTs: T0,
        endTs: T0 + 2 * HOUR,
        amountLabel: '+25%',
      },
    ]);
    expect(getHomeStayEntries([stayAt(0, 30)])[0].amountLabel).toBe('+100%');
  });
});
