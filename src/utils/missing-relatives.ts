import type { PersonTie, TieKind } from '../types/person';
import { withSharedParents } from './family-layout';

/** Someone who must exist for the ties to be true but was never added: drawn dashed on the family tree, never saved. */
export interface MissingPerson {
  id: string;
  /** The people on the map they are a parent of, to save once they are added. */
  childIds: string[];
}

export interface MissingRelatives {
  people: MissingPerson[];
  /** The parent ties that join them, and through them an aunt and her niece, to the tree. */
  ties: PersonTie[];
}

/** Kinds the family tree draws a line for. */
const LINE_KINDS: ReadonlySet<TieKind> = new Set(['parent', 'partner', 'ex-partner', 'sibling']);
/** Set between an aunt and the niece's known parent, these say that the other parent is her brother or sister. */
const NOT_SIBLINGS: ReadonlySet<TieKind> = new Set(['in-law', 'step-sibling', 'cousin', 'grandparent', 'aunt-uncle']);

const isBetween = (tie: PersonTie, a: string, b: string) =>
  (tie.aId === a && tie.bId === b) || (tie.aId === b && tie.bId === a);

function getParents(ties: PersonTie[]): Map<string, string[]> {
  const parents = new Map<string, string[]>();
  for (const tie of ties) {
    if (tie.kind !== 'parent') continue;
    const own = parents.get(tie.bId) ?? [];
    if (!own.includes(tie.aId)) parents.set(tie.bId, [...own, tie.aId]);
  }
  return parents;
}

/** Whether the tree's lines already lead from one person to the other. */
function areJoined(a: string, b: string, members: ReadonlySet<string>, ties: PersonTie[]): boolean {
  const seen = new Set([a]);
  for (const id of seen) {
    for (const tie of ties) {
      if (!LINE_KINDS.has(tie.kind) || (tie.aId !== id && tie.bId !== id)) continue;
      const other = tie.aId === id ? tie.bId : tie.aId;
      if (members.has(other)) seen.add(other);
    }
  }
  return seen.has(b);
}

/**
 * Who is missing between an aunt or uncle and a niece or nephew that no lines join yet: the niece's parent, who is
 * the aunt's brother or sister, and the two parents those have in common.
 * - A parent of the niece who is already there is taken as the aunt's brother or sister, as Add ties does, unless a
 *   tie between them or both having parents of their own says otherwise: then it is the niece's other parent.
 * - With both the niece's parents there, nothing says which side the aunt is on, so nobody is added.
 * - Nieces who aren't set as brother and sister get a parent each.
 */
export function findMissingRelatives(memberIds: string[], ties: PersonTie[]): MissingRelatives {
  const people: MissingPerson[] = [];
  const added: PersonTie[] = [];
  const members = new Set(memberIds);
  const real = new Set(memberIds);

  for (const known of [0, 1]) {
    for (const tie of ties) {
      const { aId: aunt, bId: niece } = tie;
      if (tie.kind !== 'aunt-uncle' || aunt === niece || !real.has(aunt) || !real.has(niece)) continue;
      const all = withSharedParents([...ties, ...added]);
      const parentsOf = getParents(all);
      const nieceParents = parentsOf.get(niece) ?? [];
      if (nieceParents.length !== known || areJoined(aunt, niece, members, all)) continue;

      const addParent = (parentId: string, childId: string) =>
        added.push({
          id: `missing:${tie.id}:${parentId}>${childId}`,
          aId: parentId,
          bId: childId,
          kind: 'parent',
          feeling: 0,
          strength: 1,
          createdAt: tie.createdAt,
        });
      const addPerson = (role: string, childIds: string[]) => {
        const id = `missing:${tie.id}:${role}`;
        people.push({ id, childIds: childIds.filter(child => real.has(child)) });
        members.add(id);
        for (const child of childIds) addParent(id, child);
        return id;
      };
      /** The children set as only this person's: whoever is added beside them is a parent of them all. */
      const getOwnKids = (parentId: string) =>
        [...getParents([...ties, ...added])].filter(([, own]) => own.join() === parentId).map(([kid]) => kid);

      const auntParents = parentsOf.get(aunt) ?? [];
      const [parent] = nieceParents;
      const parentParents = parent == null ? [] : (parentsOf.get(parent) ?? []);
      // Someone outside this tree is known, so nobody is missing there
      if ([...nieceParents, ...auntParents, ...parentParents].some(id => !members.has(id))) continue;

      let sibling = parent;
      let isOther = false;
      if (parent == null) sibling = addPerson('parent', [niece]);
      else if (
        (auntParents.length && parentParents.length) ||
        ties.some(other => NOT_SIBLINGS.has(other.kind) && isBetween(other, aunt, parent))
      ) {
        const kids = getOwnKids(parent);
        if (!kids.length) continue;
        sibling = addPerson('parent', kids);
        isOther = true;
      }

      // The parents the two have in common. One who is known gets the other beside them
      const shared = auntParents.length ? [...auntParents] : isOther ? [] : [...parentParents];
      if (shared.length === 1) {
        const kids = getOwnKids(shared[0]);
        if (kids.length) shared.push(addPerson('grandparent-2', kids));
      }
      if (!shared.length) shared.push(addPerson('grandparent-1', [aunt]), addPerson('grandparent-2', [aunt]));
      const joined = auntParents.length || isOther || !parentParents.length ? sibling : aunt;
      for (const id of shared) addParent(id, joined);
    }
  }
  return { people, ties: added };
}

/**
 * The parent ties to save when someone is added in a missing person's place. What the tree only works out between two
 * real people, like the aunt's parents also being the niece's mother's, is saved too once nobody in it is missing:
 * any sooner and the tree would take the family as complete and drop the other dashed people.
 */
export function getFillingTies(
  { people, ties }: MissingRelatives,
  missingId: string,
  personId: string,
): { parentId: string; childId: string }[] {
  const spot = people.find(person => person.id === missingId);
  if (!spot) return [];
  const isMissing = (id: string) => id !== missingId && people.some(person => person.id === id);
  const parentsOf = getParents(ties);
  const pairs = spot.childIds.map(childId => ({ parentId: missingId, childId }));
  const children = ties.filter(tie => tie.aId === missingId && !spot.childIds.includes(tie.bId)).map(tie => tie.bId);
  for (const childId of [missingId, ...children]) {
    const parents = parentsOf.get(childId) ?? [];
    if (isMissing(childId) || parents.some(isMissing)) continue;
    for (const parentId of parents) pairs.push({ parentId, childId });
  }
  const swap = (id: string) => (id === missingId ? personId : id);
  return pairs.map(({ parentId, childId }) => ({ parentId: swap(parentId), childId: swap(childId) }));
}

/** "Mia's parent", for the dashed person's label and the screen that adds them. */
export function describeMissing({ childIds }: MissingPerson, nameOf: (id: string) => string | undefined): string {
  const name = nameOf(childIds[0]);
  return name ? `${name}’s parent` : 'your parent';
}
