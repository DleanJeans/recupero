import type { PersonTie, TieKind } from '../src/types/person';
import { ME_ID } from '../src/utils/people-map-utils';
import {
  getOtherFamilyRows,
  getRelationChips,
  getTieRows,
  getTieSides,
  getUnplacedIds,
  sortTieRows,
} from '../src/utils/tie-list-utils';

const tie = (aId: string, bId: string, kind: TieKind): PersonTie => ({
  id: `${aId}-${bId}-${kind}`,
  aId,
  bId,
  kind,
  feeling: 1,
  strength: 2,
  createdAt: 0,
});
const parentsOf = (child: string, ...parents: string[]) => parents.map(parent => tie(parent, child, 'parent'));
const idsIn = (ties: PersonTie[]) => new Set(ties.flatMap(item => [item.aId, item.bId]).filter(id => id !== ME_ID));
const rowsFor = (ties: PersonTie[]) => getTieRows(ME_ID, ties, idsIn(ties), [], 0);
const side = (ties: PersonTie[], parentId: string) =>
  [...(getTieSides(ties).find(item => item.parentId === parentId)?.memberIds ?? [])].sort();

const family = [
  ...parentsOf(ME_ID, 'mum', 'dad'),
  ...parentsOf('dad', 'grandpa'),
  ...parentsOf('uncle', 'grandpa'),
  ...parentsOf('ben', 'uncle'),
  ...parentsOf('mum', 'nana'),
  tie('uncle', 'auntie', 'partner'),
  tie('pal', ME_ID, 'friend'),
];

describe('the Ties tab list', () => {
  it('lists saved and worked out relations, closest first, then family and friends', () => {
    const rows = rowsFor(family);
    const all = [...rows, ...getOtherFamilyRows(rows, [], family, idsIn(family), [], 0)];
    const sorted = sortTieRows(all, id => id).map(row => `${row.otherId} ${row.kind}`);
    expect(sorted).toEqual([
      'dad Parent',
      'mum Parent',
      'grandpa Grandparent',
      'nana Grandparent',
      'uncle Aunt/Uncle',
      'ben Cousin',
      'auntie Family',
      'pal Friend',
    ]);
  });

  it('has a chip with a count for each relation there is', () => {
    const chips = getRelationChips(rowsFor(family)).map(chip => `${chip.label} ${chip.count}`);
    expect(chips).toEqual(['All 7', 'Parents 2', 'Grandparents 2', 'Aunts/Uncles 1', 'Cousins 1', 'Friends 1']);
  });

  it("splits the family by each parent's side, parents left out", () => {
    expect(side(family, 'dad')).toEqual(['auntie', 'ben', 'grandpa', 'uncle']);
    expect(side(family, 'mum')).toEqual(['nana']);
  });

  it('puts a grandparent set on you on the side of the parent whose brother or sister is their child', () => {
    const ties = [
      ...parentsOf(ME_ID, 'mum', 'dad'),
      tie('grandpa', ME_ID, 'grandparent'),
      ...parentsOf('uncle', 'grandpa'),
      tie('uncle', 'dad', 'sibling'),
    ];
    expect(side(ties, 'dad')).toEqual(['grandpa', 'uncle']);
    expect(side(ties, 'mum')).toEqual([]);
  });

  it('puts them on the only parent without two parents of their own', () => {
    const ties = [
      ...parentsOf(ME_ID, 'mum', 'dad'),
      ...parentsOf('mum', 'nana', 'papa'),
      tie('grandpa', ME_ID, 'grandparent'),
    ];
    expect(side(ties, 'dad')).toEqual(['grandpa']);
  });

  it('says who is on neither side when it could be either parent', () => {
    const ties = [
      ...parentsOf(ME_ID, 'mum', 'dad'),
      tie('grandpa', ME_ID, 'grandparent'),
      ...parentsOf('x', 'grandpa'),
    ];
    expect(side(ties, 'dad')).toEqual([]);
    expect(getUnplacedIds(rowsFor(ties), getTieSides(ties)).sort()).toEqual(['grandpa', 'x']);
  });
});
