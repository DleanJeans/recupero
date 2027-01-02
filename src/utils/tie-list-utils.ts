import type { PersonContact, PersonGroup, PersonTie } from '../types/person';
import {
  findTie,
  getMapGroups,
  getMyFamilyIds,
  getMyLink,
  ME_ID,
  orientTie,
  RELATION_CHOICES,
  RELATION_LABELS,
  type RelationChoice,
  relationTo,
} from './people-map-utils';
import { getFamilySide, getMyParentIds } from './reach-out-filter-utils';
import { getDeducedTies } from './tie-deduction-utils';

/** `family`: on your family tree, with no tie to you saved or worked out. */
export type RowRelation = RelationChoice | 'family';

/** One line of a Ties list: someone, and what they are to the person whose list it is. */
export interface TieRow {
  key: string;
  tieId?: string;
  otherId: string;
  /** Missing on your own line to someone when nothing says what you are to them. */
  relation?: RowRelation;
  kind: string;
  feeling: number;
  feelingBack?: number;
  strength: number;
  /** Worked out between two others: nothing was said about how they get along. */
  noFeeling?: boolean;
}

/** The saved ties, then your own line (there before you set it), then those the other ties make a relative. */
export function getTieRows(
  personId: string,
  ties: PersonTie[],
  personIds: ReadonlySet<string>,
  contacts: PersonContact[],
  now: number,
): TieRow[] {
  const myStrength = (id: string) => getMyLink(id, ties, contacts, now).strength;
  const rows: TieRow[] = ties
    .filter(tie => tie.aId === personId || tie.bId === personId)
    .map(tie => {
      const link = orientTie(tie, personId);
      const withMe = link.toId === ME_ID || personId === ME_ID;
      const relation = relationTo(tie, personId);
      return {
        key: tie.id,
        tieId: tie.id,
        otherId: link.toId,
        relation,
        kind: RELATION_LABELS[relation],
        feeling: link.feeling,
        feelingBack: link.feelingBack,
        strength: withMe ? myStrength(personId === ME_ID ? link.toId : personId) : link.strength,
      };
    });
  const deduced = getDeducedTies(ties).get(personId);
  if (personId !== ME_ID && !findTie(ties, ME_ID, personId)) {
    const relation = deduced?.get(ME_ID);
    const kind = relation ? RELATION_LABELS[relation] : 'Not set';
    rows.unshift({ key: 'me', otherId: ME_ID, relation, kind, feeling: 0, strength: myStrength(personId) });
  }
  const relatives = [...(deduced ?? [])]
    .filter(([id]) => id !== ME_ID && personIds.has(id))
    .sort(([, a], [, b]) => RELATION_CHOICES.indexOf(a) - RELATION_CHOICES.indexOf(b));
  for (const [id, relation] of relatives) {
    const mine = personId === ME_ID;
    rows.push({
      key: `deduced:${id}`,
      otherId: id,
      relation,
      kind: RELATION_LABELS[relation],
      feeling: 0,
      strength: mine ? myStrength(id) : 0,
      noFeeling: !mine,
    });
  }
  return rows;
}

/** Your own list: everyone else on your family tree too, such as an uncle's partner. */
export function getOtherFamilyRows(
  rows: TieRow[],
  groups: PersonGroup[],
  ties: PersonTie[],
  personIds: ReadonlySet<string>,
  contacts: PersonContact[],
  now: number,
): TieRow[] {
  const listed = new Set(rows.map(row => row.otherId));
  return getMyFamilyIds(getMapGroups(groups, [...personIds]), ties)
    .filter(id => id !== ME_ID && personIds.has(id) && !listed.has(id))
    .map(id => ({
      key: `family:${id}`,
      otherId: id,
      relation: 'family' as const,
      kind: 'Family',
      feeling: 0,
      strength: getMyLink(id, ties, contacts, now).strength,
    }));
}

const ORDER: RowRelation[] = [
  ...RELATION_CHOICES.filter(relation => relation !== 'friend' && relation !== 'other'),
  'family',
  'friend',
  'other',
];

const CHIP_LABELS: Record<RowRelation, string> = {
  parent: 'Parents',
  child: 'Children',
  partner: 'Partner',
  'ex-partner': 'Exes',
  sibling: 'Siblings',
  'step-sibling': 'Step siblings',
  grandparent: 'Grandparents',
  grandchild: 'Grandchildren',
  'aunt-uncle': 'Aunts/Uncles',
  'niece-nephew': 'Nieces/Nephews',
  cousin: 'Cousins',
  'in-law': 'In-laws',
  relative: 'Relatives',
  family: 'Other family',
  friend: 'Friends',
  other: 'Others',
};

/** Your own line first, then the closest relations, by name within each. */
export function sortTieRows(rows: TieRow[], nameOf: (id: string) => string): TieRow[] {
  const rank = (row: TieRow) =>
    row.otherId === ME_ID ? -1 : row.relation ? ORDER.indexOf(row.relation) : ORDER.length;
  return [...rows].sort((a, b) => rank(a) - rank(b) || nameOf(a.otherId).localeCompare(nameOf(b.otherId)));
}

export interface RelationChip {
  id: RowRelation | 'all';
  label: string;
  count: number;
}

const countPeople = (rows: TieRow[]) => new Set(rows.map(row => row.otherId)).size;

/** "All", then each relation someone in the list has. */
export function getRelationChips(rows: TieRow[]): RelationChip[] {
  const chips = ORDER.flatMap(relation => {
    const count = countPeople(rows.filter(row => row.relation === relation));
    return count ? [{ id: relation, label: CHIP_LABELS[relation], count }] : [];
  });
  return [{ id: 'all', label: 'All', count: countPeople(rows) }, ...chips];
}

export interface TieSide {
  parentId: string;
  memberIds: ReadonlySet<string>;
}

/**
 * The ties, with a grandparent set straight on you also made the parent of one of yours, when only one of them can be
 * meant: the one whose brother or sister is their child, or the only one without two parents already.
 */
function withPlacedGrandparents(ties: PersonTie[]): PersonTie[] {
  const parents = getMyParentIds(ties);
  const parentsOf = (id: string) => ties.filter(tie => tie.kind === 'parent' && tie.bId === id).map(tie => tie.aId);
  const deduced = getDeducedTies(ties);
  const isSibling = (a: string, b: string) =>
    ties.some(
      tie => tie.kind === 'sibling' && ((tie.aId === a && tie.bId === b) || (tie.aId === b && tie.bId === a)),
    ) || deduced.get(a)?.get(b) === 'sibling';
  const placed = ties.flatMap(tie => {
    if (tie.kind !== 'grandparent' || tie.bId !== ME_ID) return [];
    if (parents.some(parent => parentsOf(parent).includes(tie.aId))) return [];
    const children = ties.filter(other => other.kind === 'parent' && other.aId === tie.aId).map(other => other.bId);
    let owners = parents.filter(parent => children.some(child => isSibling(child, parent)));
    if (!owners.length && parents.length >= 2) owners = parents.filter(parent => parentsOf(parent).length < 2);
    if (owners.length !== 1) return [];
    return [{ ...tie, id: `side:${tie.id}`, kind: 'parent' as const, bId: owners[0] }];
  });
  return placed.length ? [...ties, ...placed] : ties;
}

/** Each of your parents' side of the family, your parents themselves left with your closest family. */
export function getTieSides(ties: PersonTie[]): TieSide[] {
  const parents = getMyParentIds(ties);
  const placed = withPlacedGrandparents(ties);
  return parents.map(parentId => {
    const memberIds = getFamilySide(parentId, placed);
    for (const parent of parents) memberIds.delete(parent);
    return { parentId, memberIds };
  });
}

/** Relatives who belong on a side but nothing says which. */
export function getUnplacedIds(rows: TieRow[], sides: TieSide[]): string[] {
  const relations: ReadonlySet<RowRelation> = new Set(['grandparent', 'aunt-uncle', 'cousin', 'family']);
  const ids = rows
    .filter(row => row.relation && relations.has(row.relation))
    .map(row => row.otherId)
    .filter(id => !sides.some(side => side.memberIds.has(id)));
  return [...new Set(ids)];
}
