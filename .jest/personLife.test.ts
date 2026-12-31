vi.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: vi.fn(async () => null), setItem: vi.fn(async () => undefined), removeItem: vi.fn() },
}));

import { NATIONALITIES } from '../src/data/nationalities';
import { EMPTY_PERSON, usePeopleStore } from '../src/store/people-store';
import type { Person } from '../src/types/person';
import { hashText, planSync, recordDocId, splitStore } from '../src/utils/cloud-sync-records';
import { getDateLocale, parseBirthday, parseBirthdayInput } from '../src/utils/people-utils';
import {
  describeDeath,
  formatStoredLunarDate,
  getDeathDateProblem,
  isVietnamese,
  suggestNationalities,
} from '../src/utils/person-life-utils';
import { getSocialSummary } from '../src/utils/social-utils';

const person = (id: string, extra: Partial<Person> = {}): Person => ({
  ...EMPTY_PERSON,
  id,
  name: id,
  createdAt: 1,
  ...extra,
});

describe('nationality', () => {
  it('knows Vietnamese however it is typed', () => {
    for (const text of ['Vietnamese', 'vietnamese ', 'Việt Nam', 'Người Việt', 'VN', 'Vietnamese American'])
      expect(isVietnamese(text)).toBe(true);
    for (const text of ['', undefined, 'French', 'Soviet']) expect(isVietnamese(text)).toBe(false);
  });

  it('offers what your people have first, then what matches the typing', () => {
    const people = [
      person('a', { nationality: 'French' }),
      person('b', { nationality: 'French' }),
      person('c', { nationality: 'Vietnamese' }),
      person('d'),
    ];
    expect(suggestNationalities('', people, NATIONALITIES)).toEqual(['French', 'Vietnamese']);
    expect(suggestNationalities('', [], NATIONALITIES)).toEqual(['Vietnamese']);
    expect(suggestNationalities('vie', [], NATIONALITIES)).toEqual(['Vietnamese']);
    expect(suggestNationalities('Việt Nam', [], NATIONALITIES)).toEqual(['Vietnamese']);
    expect(suggestNationalities('korean', [], NATIONALITIES)).toEqual(['North Korean', 'South Korean']);
    expect(suggestNationalities('vietnamese', [], NATIONALITIES)).toEqual([]);
  });
});

describe('date of death', () => {
  it('adds the lunar date for Vietnamese people only', () => {
    expect(describeDeath({ deathDate: '2023-04-01', nationality: 'Vietnamese' })).toBe(
      'Died 1 Apr 2023 · Lunar 11 tháng 2 nhuận, Quý Mão',
    );
    expect(describeDeath({ deathDate: '2023-04-01', nationality: 'French' })).toBe('Died 1 Apr 2023');
    expect(describeDeath({ deathDate: '04-01', nationality: 'Vietnamese' })).toBe('Died 1 Apr');
    expect(describeDeath({})).toBe('Deceased');
    expect(formatStoredLunarDate('1805-01-01')).toBeUndefined();
  });

  it('catches a date in the future or before the birthday', () => {
    const now = new Date(2026, 11, 31).getTime();
    expect(getDeathDateProblem('2027-01-01', '', now)).toBe('in the future');
    expect(getDeathDateProblem('2026-12-31', '', now)).toBeUndefined();
    expect(getDeathDateProblem('1980-01-01', '1980-01-02', now)).toBe('before their birthday');
    expect(getDeathDateProblem('1980-01-01', '01-02', now)).toBeUndefined();
    expect(getDeathDateProblem('', '1980-01-02', now)).toBeUndefined();
  });

  it('takes years back to 1800', () => {
    expect(parseBirthday('1888-03-12')).toEqual({ year: 1888, month: 3, day: 12 });
    expect(parseBirthdayInput('1888-03-12', getDateLocale('ymd'))).toBe('1888-03-12');
    expect(parseBirthday('1799-03-12')).toBeUndefined();
  });
});

describe('people who have died', () => {
  it('are never due a message, and are listed on their own', () => {
    const { reachOut, inTouch, deceased } = getSocialSummary(
      [person('Lan'), person('Tư', { deceased: true }), person('Ba', { deceased: true })],
      [{ id: 'c', personId: 'Tư', ts: 1, kind: 'call', source: 'manual' }],
      Date.now(),
    );
    expect(reachOut.map(status => status.person.id)).toEqual(['Lan']);
    expect(inTouch).toEqual([]);
    expect(deceased.map(item => item.id)).toEqual(['Ba', 'Tư']);
  });
});

describe('sync of the new fields', () => {
  const KEY = 'recupero-people';
  const died = person('p1', { nationality: 'Vietnamese', deceased: true, deathDate: '2019-03-12' });
  const records = (people: Person[]) =>
    splitStore(KEY, JSON.stringify({ state: { people, selfProfile: [], contacts: [], ties: [], groups: [] } }));
  const hashes = (people: Person[]) => Object.fromEntries(records(people).map(r => [recordDocId(r), hashText(r.data)]));
  const sent = (plan: ReturnType<typeof planSync>) =>
    plan.push.filter(r => r.id.includes('/people/')).map(r => JSON.parse(r.data ?? 'null'));

  it('keeps them when a copy that does not know them saves the same person', () => {
    usePeopleStore.setState({ people: [died] });
    // What the form of an older build saves: everything it loaded, with the name changed
    usePeopleStore.getState().updatePerson('p1', { ...died, name: 'Ông Tư' });
    const [saved] = usePeopleStore.getState().people;
    expect(saved).toEqual({ ...died, name: 'Ông Tư' });
    expect(sent(planSync(records([saved]), [], hashes([died])))).toEqual([saved]);
  });

  it('keeps them when an older copy changed the same person before it got them', () => {
    const before = person('p1');
    const renamed = { ...before, name: 'Ông Tư' };
    const cloud = records([died]).map(r => ({ ...r }));
    const plan = planSync(records([renamed]), cloud, hashes([before]));
    expect(sent(plan)).toEqual([{ ...renamed, nationality: 'Vietnamese', deceased: true, deathDate: '2019-03-12' }]);
  });

  it('lets someone be set back to living', () => {
    const living = { ...died, deceased: false, deathDate: '' };
    const cloud = records([{ ...died, phone: '123' }]);
    expect(sent(planSync(records([living]), cloud, hashes([died])))[0]).toMatchObject({
      deceased: false,
      deathDate: '',
    });
  });
});
