import { EMPTY_PERSON, usePeopleStore } from '../src/store/people-store';
import type { Person, PersonTie } from '../src/types/person';
import {
  applyHousehold,
  describeMoves,
  describeResidents,
  getResidentIds,
  sortHouseholdChoices,
} from '../src/utils/household-utils';

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
}));

const person = (id: string, patch: Partial<Person> = {}): Person => ({
  ...EMPTY_PERSON,
  id,
  name: id,
  createdAt: 1,
  ...patch,
});
const tie = (aId: string, bId: string, kind: PersonTie['kind']) => ({ id: aId + bId, aId, bId, kind }) as PersonTie;

describe('household', () => {
  it('moves everyone picked in and the others out, leaving the rest as they were', () => {
    const people = [person('Ana', { placeId: 'flat' }), person('Ben', { placeId: 'farm' }), person('Cleo')];
    const next = applyHousehold(
      people,
      'flat',
      new Map([
        ['Ana', false],
        ['Ben', true],
      ]),
    );
    expect(next.map(item => item.placeId)).toEqual(['', 'flat', undefined]);
    expect(next[2]).toBe(people[2]);
    // Someone not listed (added on another device meanwhile) keeps their home
    expect(applyHousehold(people, 'flat', new Map([['Ben', true]]))[0]).toBe(people[0]);
  });

  it('offers who lives there first, then close family, then other ties', () => {
    const people = [
      person('Zoe'),
      person('Ed', { placeId: 'flat' }),
      person('Ben'),
      person('Cleo'),
      person('Gus', { deceased: true }),
      person('Hal', { deceased: true, placeId: 'flat' }),
    ];
    const ties = [tie('Ed', 'Zoe', 'partner'), tie('Cleo', 'Ed', 'friend')];
    const names = (near?: string[]) => sortHouseholdChoices(people, ties, 'flat', near).map(item => item.name);
    expect(names()).toEqual(['Ed', 'Hal', 'Zoe', 'Cleo', 'Ben']);
    expect(names(['Ben'])[0]).toBe('Ben');
  });

  it('says who lives there', () => {
    expect(describeResidents([], false)).toBeUndefined();
    expect(describeResidents([], true)).toBe('You live here');
    expect(describeResidents(['Ana'], false)).toBe('Ana lives here');
    expect(describeResidents(['Ana', 'Ben'], true)).toBe('Ana, Ben and you live here');
    expect(describeResidents(['Ana', 'Ben', 'Cleo', 'Ed'], false)).toBe('Ana, Ben, Cleo +1 live here');
    const people = [person('Ana', { placeId: 'flat' }), person('Gus', { placeId: 'flat', deceased: true })];
    expect(getResidentIds('flat', people, { placeId: 'flat' })).toEqual(['me', 'Ana']);
  });

  it('warns who moves from another home', () => {
    const places = [
      { id: 'flat', name: 'Old flat' },
      { id: 'farm', name: 'Farm' },
    ];
    const picked = [{ label: 'Ana', placeId: 'flat' }, { label: 'Ben', placeId: 'farm' }, { label: 'Cleo' }];
    expect(describeMoves(picked, 'flat', places)).toBe('Moves Ben from Farm');
    expect(describeMoves(picked.slice(0, 1), 'flat', places)).toBeUndefined();
  });

  it('saves several people and you in one go', () => {
    usePeopleStore.setState({ people: [person('Ana'), person('Ben')], selfProfile: [] });
    const { setHousehold } = usePeopleStore.getState();
    setHousehold(
      'flat',
      new Map([
        ['me', false],
        ['Ana', true],
        ['Ben', true],
      ]),
    );
    expect(usePeopleStore.getState().people.map(item => item.placeId)).toEqual(['flat', 'flat']);
    expect(usePeopleStore.getState().selfProfile).toEqual([]);
    setHousehold('flat', new Map([['me', true]]));
    expect(usePeopleStore.getState().selfProfile).toMatchObject([{ id: 'me', placeId: 'flat' }]);
  });
});
