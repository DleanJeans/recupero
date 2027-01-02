import type { PersonTie, TieKind } from '../types/person';
import type { RelationChoice } from './people-map-utils';

/** What each person is to another, by viewer then other, for pairs with no tie of their own. */
export type DeducedTies = ReadonlyMap<string, ReadonlyMap<string, RelationChoice>>;

/** A tie of one of these kinds says two people aren't also brother or sister. */
const NOT_SIBLING_KINDS: ReadonlySet<TieKind> = new Set([
  'parent',
  'partner',
  'ex-partner',
  'step-sibling',
  'grandparent',
  'aunt-uncle',
  'cousin',
  'in-law',
]);

type Links = Map<string, Set<string>>;

const EMPTY: ReadonlySet<string> = new Set();
const pairKey = (a: string, b: string) => (a < b ? `${a}\n${b}` : `${b}\n${a}`);

function link(links: Links, from: string, to: string) {
  const found = links.get(from);
  if (found) found.add(to);
  else links.set(from, new Set([to]));
}

/**
 * The relations the saved ties make certain: sibling, grandparent and grandchild, aunt or uncle and niece or nephew,
 * and cousin. Nothing that hangs on a guess: no parent from a partner or a sibling (they can be a step or half one),
 * no in-law (a partner may not be married to them). A pair with a tie of any kind keeps just what was set.
 */
export function deduceTies(ties: readonly PersonTie[]): DeducedTies {
  const parents: Links = new Map();
  const children: Links = new Map();
  const siblingTies: Links = new Map();
  // Said outright, from the younger to the older, and cousins both ways
  const grandparentTies: Links = new Map();
  const auntTies: Links = new Map();
  const cousinTies: Links = new Map();
  const tied = new Set<string>();
  const notSiblings = new Set<string>();
  const saidSiblings = new Set<string>();
  const ids = new Set<string>();

  for (const { aId, bId, kind } of ties) {
    if (aId === bId) continue;
    ids.add(aId).add(bId);
    tied.add(pairKey(aId, bId));
    if (NOT_SIBLING_KINDS.has(kind)) notSiblings.add(pairKey(aId, bId));
    if (kind === 'parent') {
      link(parents, bId, aId);
      link(children, aId, bId);
    } else if (kind === 'grandparent') link(grandparentTies, bId, aId);
    else if (kind === 'aunt-uncle') link(auntTies, bId, aId);
    else if (kind === 'sibling') {
      saidSiblings.add(pairKey(aId, bId));
      link(siblingTies, aId, bId);
      link(siblingTies, bId, aId);
    } else if (kind === 'cousin') {
      link(cousinTies, aId, bId);
      link(cousinTies, bId, aId);
    }
  }

  const parentsOf = (id: string) => parents.get(id) ?? EMPTY;
  const childrenOf = (id: string) => children.get(id) ?? EMPTY;
  const sharedParents = (a: string, b: string) => [...parentsOf(a)].filter(parent => parentsOf(b).has(parent)).length;

  // One step away: a saved sibling tie, or a parent in common
  const near = (id: string) =>
    new Set([...(siblingTies.get(id) ?? []), ...[...parentsOf(id)].flatMap(parent => [...childrenOf(parent)])]);

  const siblingCache = new Map<string, Set<string>>();
  /** Brothers and sisters, and theirs, but not two whose parents are all different. */
  const siblingsOf = (id: string) => {
    let found = siblingCache.get(id);
    if (found) return found;
    found = new Set<string>();
    const queue = [id];
    for (const next of queue) {
      for (const other of near(next)) {
        if (other === id || found.has(other)) continue;
        const key = pairKey(id, other);
        if (!saidSiblings.has(key)) {
          if (notSiblings.has(key)) continue;
          if (parentsOf(id).size && parentsOf(other).size && !sharedParents(id, other)) continue;
        }
        found.add(other);
        queue.push(other);
      }
    }
    siblingCache.set(id, found);
    return found;
  };

  /** Them and whoever has the same two parents: what was said about one of them holds for all. */
  const fullSiblings = (id: string) => [id, ...[...siblingsOf(id)].filter(other => sharedParents(id, other) >= 2)];
  const saidOf = (links: Links, id: string) => fullSiblings(id).flatMap(one => [...(links.get(one) ?? [])]);

  const grandparentsOf = (id: string) =>
    new Set([...[...parentsOf(id)].flatMap(parent => [...parentsOf(parent)]), ...saidOf(grandparentTies, id)]);

  const auntsOf = (id: string) => {
    const found = new Set(saidOf(auntTies, id));
    for (const parent of parentsOf(id)) for (const other of siblingsOf(parent)) found.add(other);
    // With both parents known, a grandparent's other child can only be an aunt or uncle
    if (parentsOf(id).size >= 2) {
      for (const grandparent of grandparentsOf(id)) for (const child of childrenOf(grandparent)) found.add(child);
    }
    for (const parent of parentsOf(id)) found.delete(parent);
    found.delete(id);
    return found;
  };

  const result = new Map<string, Map<string, RelationChoice>>();
  const put = (viewer: string, other: string, relation: RelationChoice) => {
    const known = result.get(viewer);
    if (known) known.set(other, relation);
    else result.set(viewer, new Map([[other, relation]]));
  };
  /** Records what each is to the other, unless they have a tie or a closer relation was found first. */
  const add = (viewer: string, other: string, relation: RelationChoice, back: RelationChoice) => {
    if (viewer === other || tied.has(pairKey(viewer, other)) || result.get(viewer)?.has(other)) return;
    put(viewer, other, relation);
    put(other, viewer, back);
  };

  // Closest first, so that wins when two could be said
  for (const id of ids) for (const other of siblingsOf(id)) add(id, other, 'sibling', 'sibling');
  for (const id of ids) for (const other of grandparentsOf(id)) add(id, other, 'grandparent', 'grandchild');
  for (const id of ids) for (const other of auntsOf(id)) add(id, other, 'aunt-uncle', 'niece-nephew');
  for (const id of ids) {
    const cousins = [...saidOf(cousinTies, id), ...[...auntsOf(id)].flatMap(aunt => [...childrenOf(aunt)])];
    for (const other of cousins) add(id, other, 'cousin', 'cousin');
  }
  return result;
}

let last: { ties: readonly PersonTie[]; deduced: DeducedTies } | undefined;

/** The same, kept until the ties change. */
export function getDeducedTies(ties: readonly PersonTie[]): DeducedTies {
  if (last?.ties !== ties) last = { ties, deduced: deduceTies(ties) };
  return last.deduced;
}
