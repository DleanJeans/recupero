import type { Person, PersonGroup, PersonTie, TieKind } from '../src/types/person';
import { ME_ID } from '../src/utils/people-map-utils';
import { getFamilySide, getReachOutFilters } from '../src/utils/reach-out-filter-utils';

const tie = (aId: string, bId: string, kind: TieKind): PersonTie => ({
  id: `${aId}-${bId}-${kind}`,
  aId,
  bId,
  kind,
  feeling: 1,
  strength: 2,
  createdAt: 0,
});

const person = (id: string, deceased = false): Person => ({
  id,
  name: id,
  emoji: '🧑',
  nicknames: '',
  phone: '',
  birthday: '',
  address: '',
  preferences: '',
  nudgeDays: 14,
  deceased,
  createdAt: 0,
});

// A made-up family: Ann and Bob are your parents
const TIES = [
  tie('Ann', ME_ID, 'parent'),
  tie('Bob', ME_ID, 'parent'),
  tie('Ann', 'Bob', 'partner'),
  tie('Ann', 'Sis', 'parent'),
  tie('Bob', 'Sis', 'parent'),
  tie('Sis', 'Niece', 'parent'),
  tie('Gran', 'Ann', 'parent'),
  tie('Gramps', 'Gran', 'partner'),
  tie('Ann', 'Aunt', 'sibling'),
  tie('Gran', 'Aunt', 'parent'),
  tie('Aunt', 'Husband', 'partner'),
  tie('Aunt', 'Cousin', 'parent'),
  tie('Husband', 'Cousin', 'parent'),
  tie('Husbandma', 'Husband', 'parent'),
  tie('Bob', 'Uncle', 'sibling'),
  tie('Bob', 'Bobcousin', 'cousin'),
  tie('Greataunt', 'Bob', 'aunt-uncle'),
];

describe('getFamilySide', () => {
  it('takes one parent’s relatives and their partners, not the other parent or your household', () => {
    expect([...getFamilySide('Ann', TIES)].sort()).toEqual(['Ann', 'Aunt', 'Cousin', 'Gramps', 'Gran', 'Husband']);
    expect([...getFamilySide('Bob', TIES)].sort()).toEqual(['Bob', 'Bobcousin', 'Greataunt', 'Uncle']);
  });
});

describe('getReachOutFilters', () => {
  const people = ['Ann', 'Bob', 'Sis', 'Aunt', 'Friend'].map(id => person(id));
  const group = (id: string, memberIds: string[], createdAt: number): PersonGroup => ({
    id,
    name: id,
    emoji: '👥',
    kind: 'friends',
    memberIds,
    createdAt,
  });
  const labelOf = (item: Person) => item.name;

  it('lists both sides, then groups oldest first, leaving out ones with nobody living', () => {
    const groups = [group('Club', ['Friend'], 2), group('School', ['Friend'], 1), group('Empty', [], 3)];
    const filters = getReachOutFilters(people, TIES, groups, labelOf);
    expect(filters.map(filter => filter.label)).toEqual(["Ann's side", "Bob's side", 'School', 'Club']);
  });

  it('keeps a side whose parent has died while relatives are living', () => {
    const filters = getReachOutFilters([person('Ann', true), person('Aunt')], TIES, [], labelOf);
    expect(filters.map(filter => filter.label)).toEqual(["Ann's side"]);
  });

  it('has no sides without a parent tie', () => {
    expect(getReachOutFilters(people, [], [], labelOf)).toEqual([]);
  });
});
