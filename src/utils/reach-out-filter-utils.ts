import type { Person, PersonGroup, PersonTie, TieKind } from '../types/person';
import { ME_ID } from './people-map-utils';

/** One way to narrow Reach out: a parent's side of the family, or one of your groups. */
export interface ReachOutFilter {
  id: string;
  label: string;
  memberIds: ReadonlySet<string>;
}

const UP_KINDS: ReadonlySet<TieKind> = new Set(['parent', 'grandparent', 'aunt-uncle']);
const LEVEL_KINDS: ReadonlySet<TieKind> = new Set(['sibling', 'cousin']);
/** Come along with someone on a side, without bringing their own family. */
const JOINED_KINDS: ReadonlySet<TieKind> = new Set(['partner', 'step-sibling', 'relative']);

const otherEnd = (tie: PersonTie, id: string) => (tie.aId === id ? tie.bId : tie.bId === id ? tie.aId : undefined);

export function getMyParentIds(ties: PersonTie[]): string[] {
  return [...new Set(ties.filter(tie => tie.kind === 'parent' && tie.bId === ME_ID).map(tie => tie.aId))];
}

/** You and your closest family, who belong to neither side. */
function getOwnHousehold(ties: PersonTie[]): Set<string> {
  const parents = new Set(getMyParentIds(ties));
  const own = new Set([ME_ID]);
  for (const tie of ties) {
    if (tie.kind === 'parent' && parents.has(tie.aId)) own.add(tie.bId);
    if (tie.kind === 'parent' && tie.aId === ME_ID) own.add(tie.bId);
    const mate = otherEnd(tie, ME_ID);
    if (mate && ['partner', 'ex-partner', 'sibling', 'step-sibling'].includes(tie.kind)) own.add(mate);
  }
  return own;
}

/**
 * Everyone on one parent's side of your family: that parent, those above them with their brothers, sisters and
 * cousins, everyone below any of those, and their partners. Your other parent and your own household are left out, and
 * nothing is followed through them.
 */
export function getFamilySide(parentId: string, ties: PersonTie[]): Set<string> {
  const left = getOwnHousehold(ties);
  for (const id of getMyParentIds(ties)) left.add(id);
  left.delete(parentId);

  const side = new Set<string>();
  /** Adds who `next` finds from each id, and from those, and so on. */
  const spread = (from: Iterable<string>, next: (tie: PersonTie, id: string) => string | undefined) => {
    const queue = [...from];
    for (const id of queue) {
      for (const tie of ties) {
        const found = next(tie, id);
        if (!found || left.has(found) || side.has(found)) continue;
        side.add(found);
        queue.push(found);
      }
    }
  };

  // Straight up from the parent
  side.add(parentId);
  spread([parentId], (tie, id) => (UP_KINDS.has(tie.kind) && tie.bId === id ? tie.aId : undefined));
  // Their brothers, sisters and cousins
  for (const id of [...side]) {
    for (const tie of ties) {
      const other = LEVEL_KINDS.has(tie.kind) ? otherEnd(tie, id) : undefined;
      if (other && !left.has(other)) side.add(other);
    }
  }
  // Everyone below
  spread([...side], (tie, id) => (UP_KINDS.has(tie.kind) && tie.aId === id ? tie.bId : undefined));
  // Partners and the like
  for (const id of [...side]) {
    for (const tie of ties) {
      const other = JOINED_KINDS.has(tie.kind) ? otherEnd(tie, id) : undefined;
      if (other && !left.has(other)) side.add(other);
    }
  }
  return side;
}

/** Your parents' sides, then your groups, oldest first. Ones with nobody living in the list are left out. */
export function getReachOutFilters(
  people: Person[],
  ties: PersonTie[],
  groups: PersonGroup[],
  labelOf: (person: Person) => string,
): ReachOutFilter[] {
  const byId = new Map(people.map(person => [person.id, person]));
  const sides = getMyParentIds(ties).flatMap(parentId => {
    const parent = byId.get(parentId);
    return parent
      ? [{ id: `side:${parentId}`, label: `${labelOf(parent)}'s side`, memberIds: getFamilySide(parentId, ties) }]
      : [];
  });
  const own = [...groups]
    .sort((a, b) => a.createdAt - b.createdAt)
    .map(group => ({ id: group.id, label: group.name, memberIds: new Set(group.memberIds) }));
  return [...sides, ...own].filter(filter =>
    people.some(person => !person.deceased && filter.memberIds.has(person.id)),
  );
}
