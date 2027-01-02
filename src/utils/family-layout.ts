import type { PersonTie, TieKind } from '../types/person';

/**
 * Draws a family as a tree, in five steps:
 * 1. Generations: which row each person is on. Children always end up below their parents.
 * 2. Families: each set of parents with their children, and couples in chains that stay side by side.
 * 3. Order: a walk through the families gives each row an order with few crossing lines, then a search removes more.
 * 4. Columns: parents over the middle of their children, all rows at once, nobody closer than one column.
 * 5. Lines: families whose lines would touch get their bars at different heights.
 */

export interface Point {
  x: number;
  y: number;
}

/** A level or upright line. */
export interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Between two who were partners: drawn as a broken line. */
  broken?: boolean;
}

export interface GridSpot {
  col: number;
  row: number;
}

/** Kinds that say which generation someone is in: how many rows the tie's A sits above its B. */
export const GENERATIONS_ABOVE: Partial<Record<TieKind, number>> = {
  parent: 1,
  partner: 0,
  'ex-partner': 0,
  sibling: 0,
  'step-sibling': 0,
  grandparent: 2,
  'aunt-uncle': 1,
  cousin: 0,
};
/** Ties that say outright where someone sits. A grandparent, aunt or cousin tie only places who these don't reach. */
const DIRECT_KINDS: ReadonlySet<TieKind> = new Set(['parent', 'partner', 'ex-partner', 'sibling']);
const isCoupleTie = (tie: PersonTie) => tie.kind === 'partner' || tie.kind === 'ex-partner';

/**
 * The ties, plus parent ties that follow from being brother or sister: a sibling with no parents of their own on the
 * map takes the others', so an uncle hangs from your grandparents beside your dad.
 */
export function withSharedParents(ties: PersonTie[]): PersonTie[] {
  const siblings = ties.filter(tie => tie.kind === 'sibling');
  if (!siblings.length) return ties;
  const parents = new Map<string, PersonTie[]>();
  for (const tie of ties) if (tie.kind === 'parent') parents.set(tie.bId, [...(parents.get(tie.bId) ?? []), tie]);
  const added: PersonTie[] = [];
  // Again while something is handed on, so it reaches a brother of a brother
  for (let changed = true; changed; ) {
    changed = false;
    for (const tie of siblings) {
      for (const [from, to] of [
        [tie.aId, tie.bId],
        [tie.bId, tie.aId],
      ]) {
        const theirs = parents.get(from);
        if (!theirs || parents.has(to)) continue;
        const own = theirs
          .filter(parent => parent.aId !== to)
          .map(parent => ({ ...parent, id: `shared:${parent.id}:${to}`, bId: to }));
        if (!own.length) continue;
        parents.set(to, own);
        added.push(...own);
        changed = true;
      }
    }
  }
  return added.length ? [...ties, ...added] : ties;
}

type Pair = [number, number];

const hasPair = (pairs: Pair[], a: number, b: number) =>
  pairs.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

/** Parents and the children they have together. Everyone in it sits on two rows next to each other. */
interface Family {
  /** The children's row. */
  row: number;
  /** Empty for brothers and sisters whose parents aren't on the map. */
  parents: number[];
  kids: number[];
  /** Where the line down starts: between these two, or under the one. */
  source: number[];
}

/** People are numbered. A number from `ids.length` up stands in for a line that passes through a row. */
interface Model {
  ids: string[];
  /** Row of each person and stand-in. */
  rowOf: number[];
  families: Family[];
  /** Couples side by side, chained when someone has two partners: ex, person, partner. */
  chains: number[][];
  chainOf: number[];
  /** Partners who can't sit side by side, as someone's third partner. */
  apart: Pair[];
  /** Couples who were partners and aren't any more. */
  exes: Pair[];
}

// ── 1. Generations ──

/** Ties between members that place people, without the parent ties that would make someone their own ancestor. */
function getPlacingTies(memberIds: string[], ties: PersonTie[]): PersonTie[] {
  const members = new Set(memberIds);
  const below = new Map<string, string[]>();
  const isBelow = (id: string, above: string) => {
    const seen = new Set([above]);
    const queue = [above];
    while (queue.length) {
      const next = queue.pop() as string;
      if (next === id) return true;
      for (const kid of below.get(next) ?? []) {
        if (seen.has(kid)) continue;
        seen.add(kid);
        queue.push(kid);
      }
    }
    return false;
  };
  return withSharedParents(ties).filter(tie => {
    if (!members.has(tie.aId) || !members.has(tie.bId) || tie.aId === tie.bId) return false;
    if (GENERATIONS_ABOVE[tie.kind] == null) return false;
    if (tie.kind !== 'parent') return true;
    if (isBelow(tie.aId, tie.bId)) return false;
    below.set(tie.aId, [...(below.get(tie.aId) ?? []), tie.bId]);
    return true;
  });
}

/** Each person's row, 0 the oldest generation. */
function getRows(ids: string[], ties: PersonTie[], rootId?: string): Map<string, number> {
  const rows = new Map<string, number>();
  const order: string[] = [];
  const place = (id: string, row: number) => {
    rows.set(id, row);
    order.push(id);
  };
  /** Puts the other end of a tie, with one end placed, on its row */
  const follow = (tie: PersonTie) => {
    const above = GENERATIONS_ABOVE[tie.kind] ?? 0;
    if (rows.has(tie.aId)) place(tie.bId, (rows.get(tie.aId) as number) + above);
    else place(tie.aId, (rows.get(tie.bId) as number) - above);
  };
  const opens = (tie: PersonTie) => rows.has(tie.aId) !== rows.has(tie.bId);
  for (const start of rootId && ids.includes(rootId) ? [rootId, ...ids] : ids) {
    if (rows.has(start)) continue;
    let next = order.length;
    place(start, 0);
    for (;;) {
      while (next < order.length) {
        const id = order[next++];
        for (const tie of ties) {
          if (DIRECT_KINDS.has(tie.kind) && (tie.aId === id || tie.bId === id) && opens(tie)) follow(tie);
        }
      }
      const jump = ties.find(tie => !DIRECT_KINDS.has(tie.kind) && opens(tie));
      if (!jump) break;
      follow(jump);
    }
  }
  return settleRows(rows, ties);
}

/**
 * Relatives who marry, or someone who marries into the next generation, can leave a child level with a parent.
 * Moves people down until every child is below their parents and couples are level.
 */
function settleRows(start: Map<string, number>, ties: PersonTie[]): Map<string, number> {
  const parentTies = ties.filter(tie => tie.kind === 'parent');
  const couples = ties.filter(isCoupleTie).map(tie => [tie.aId, tie.bId]);
  const parentsOf = new Map<string, string[]>();
  for (const tie of parentTies) parentsOf.set(tie.bId, [...(parentsOf.get(tie.bId) ?? []), tie.aId]);
  for (const parents of parentsOf.values())
    for (let i = 1; i < parents.length; i++) couples.push([parents[0], parents[i]]);
  const settle = (level: string[][]) => {
    const rows = new Map(start);
    const at = (id: string) => rows.get(id) as number;
    for (let i = 0; i <= rows.size * 2; i++) {
      let changed = false;
      const lower = (id: string, row: number) => {
        if (at(id) >= row) return;
        rows.set(id, row);
        changed = true;
      };
      for (const tie of parentTies) lower(tie.bId, at(tie.aId) + 1);
      for (const [a, b] of level) {
        lower(a, at(b));
        lower(b, at(a));
      }
      if (!changed) return rows;
    }
    return undefined;
  };
  // Someone set as the partner of their own ancestor can't be level with them
  const rows = settle(couples) ?? settle([]) ?? new Map(start);
  const top = Math.min(...rows.values());
  for (const [id, row] of rows) rows.set(id, row - top);
  return rows;
}

// ── 2. Families ──

function buildModel(memberIds: string[], ties: PersonTie[], rootId?: string): Model {
  const ids = [...new Set(memberIds)];
  const links = getPlacingTies(ids, ties);
  const rows = getRows(ids, links, rootId);
  const rowOf = ids.map(id => rows.get(id) as number);
  const indexOf = new Map(ids.map((id, i) => [id, i]));
  const index = (id: string) => indexOf.get(id) as number;

  const parentsOf: number[][] = ids.map(() => []);
  for (const tie of links) {
    if (tie.kind !== 'parent') continue;
    const parents = parentsOf[index(tie.bId)];
    if (!parents.includes(index(tie.aId))) parents.push(index(tie.aId));
  }

  // Children with the same parents, one family per set of parents
  const byParents = new Map<string, Family>();
  parentsOf.forEach((parents, kid) => {
    const levels = new Set(parents.map(parent => rowOf[parent]));
    for (const level of levels) {
      const own = parents.filter(parent => rowOf[parent] === level).sort((a, b) => a - b);
      const key = own.join('+');
      const family = byParents.get(key) ?? { row: level + 1, parents: own, kids: [], source: own };
      family.kids.push(kid);
      byParents.set(key, family);
    }
  });
  const families = [...byParents.values()];

  // Partners first, then exes, then two with a child together, set as partners or not
  const couples: Pair[] = [];
  const exes: Pair[] = [];
  const isCouple = (a: number, b: number) => hasPair(couples, a, b);
  for (const tie of [...links].sort((a, b) => Number(a.kind === 'ex-partner') - Number(b.kind === 'ex-partner'))) {
    const [a, b] = [index(tie.aId), index(tie.bId)];
    if (!isCoupleTie(tie) || rowOf[a] !== rowOf[b] || isCouple(a, b)) continue;
    couples.push([a, b]);
    if (tie.kind === 'ex-partner') exes.push([a, b]);
  }
  for (const { parents } of families) {
    const joined = new Set(parents.slice(0, 1));
    while (joined.size < parents.length) {
      const linked = parents.find(parent => !joined.has(parent) && [...joined].some(other => isCouple(parent, other)));
      const next = linked ?? (parents.find(parent => !joined.has(parent)) as number);
      if (linked == null) couples.push([parents[0], next]);
      joined.add(next);
    }
  }

  // Side by side goes to couples with children first; nobody has more than two sides
  const haveKids = ([a, b]: Pair) => families.some(family => family.parents.includes(a) && family.parents.includes(b));
  const beside: number[][] = ids.map(() => []);
  const apart: Pair[] = [];
  const reaches = (from: number, to: number) => {
    let [last, now] = [-1, from];
    for (;;) {
      if (now === to) return true;
      const next = beside[now].find(other => other !== last);
      if (next == null) return false;
      [last, now] = [now, next];
    }
  };
  for (const couple of [...couples].sort((a, b) => Number(haveKids(b)) - Number(haveKids(a)))) {
    const [a, b] = couple;
    const full = beside[a].length > 1 || beside[b].length > 1;
    const ring = (beside[a].length > 0 && beside[b].length > 0 && (reaches(a, b) || reaches(b, a))) || false;
    if (full || ring) {
      apart.push(beside[a].length >= beside[b].length ? [a, b] : [b, a]);
      continue;
    }
    beside[a].push(b);
    beside[b].push(a);
  }
  for (const family of families) {
    const { parents } = family;
    if (parents.length < 2) continue;
    const pair = parents.flatMap(a => parents.filter(b => a < b && beside[a].includes(b)).map(b => [a, b]))[0];
    const far = apart.find(([a, b]) => parents.includes(a) && parents.includes(b));
    family.source = pair ?? [far ? far[1] : parents[0]];
  }

  // Brothers and sisters whose parents aren't on the map
  const alone = new Set(ids.map((_, i) => i).filter(i => !parentsOf[i].length));
  const group = ids.map((_, i) => i);
  const find = (i: number): number => (group[i] === i ? i : find(group[i]));
  for (const tie of links) {
    const [a, b] = [index(tie.aId), index(tie.bId)];
    if (tie.kind === 'sibling' && alone.has(a) && alone.has(b) && rowOf[a] === rowOf[b]) group[find(a)] = find(b);
  }
  const sets = new Map<number, number[]>();
  for (const i of alone) sets.set(find(i), [...(sets.get(find(i)) ?? []), i]);
  for (const kids of sets.values()) {
    if (kids.length > 1) families.push({ row: rowOf[kids[0]], parents: [], kids, source: [] });
  }

  // A child further down than the next row: a stand-in keeps a place for the line in each row it passes
  for (const family of [...families]) {
    family.kids = family.kids.map(kid => {
      let [first, last] = [-1, -1];
      for (let row = family.row; row < rowOf[kid]; row++) {
        const stand = rowOf.length;
        rowOf.push(row);
        if (last < 0) first = stand;
        else families.push({ row, parents: [last], kids: [stand], source: [last] });
        last = stand;
      }
      if (last < 0) return kid;
      families.push({ row: rowOf[kid], parents: [last], kids: [kid], source: [last] });
      return first;
    });
  }

  const chains: number[][] = [];
  const chainOf: number[] = rowOf.map(() => -1);
  rowOf.forEach((_, i) => {
    const sides = beside[i] ?? [];
    if (chainOf[i] >= 0 || sides.length > 1) return;
    const chain = [i];
    for (let next: number | undefined = sides[0]; next != null; ) {
      const [now, last]: number[] = [next, chain[chain.length - 1]];
      chain.push(now);
      next = beside[now].find(other => other !== last);
    }
    for (const member of chain) chainOf[member] = chains.length;
    chains.push(chain);
  });
  return { ids, rowOf, families, chains, chainOf, apart, exes };
}

// ── 3. Order ──

/** People by row, left to right. */
type Strip = number[][];

interface WalkOptions {
  start: number;
  /** Puts an ancestor's other descendants on the far side of the person they were reached from. */
  outer: boolean;
}

/**
 * Walks from one couple to their children, parents and in-laws, giving each family its own strip of every row and
 * putting the strips side by side. Without relatives marrying each other this draws nearly every tree without a
 * crossing: his side goes left of the couple, her side right, and a child whose partner has family goes to the end.
 */
function walkOrder(model: Model, options: WalkOptions): Strip {
  const { rowOf, families, chains, chainOf, apart } = model;
  const rowCount = Math.max(...rowOf) + 1;
  const above: Family[][] = rowOf.map(() => []);
  const below: Family[][] = rowOf.map(() => []);
  for (const family of families) {
    for (const kid of family.kids) above[kid].push(family);
    if (family.source.length) below[family.source[0]].push(family);
  }
  const seenChains = new Set<number>();
  const seenFamilies = new Set<Family>();
  const empty = (): Strip => Array.from({ length: rowCount }, () => []);
  const join = (...strips: Strip[]): Strip => empty().map((_, row) => strips.flatMap(strip => strip[row]));
  /** Rows up to `row` in one order, the rows under it in another. */
  const split = (row: number, upper: Strip[], lower: Strip[]): Strip => {
    const [top, bottom] = [join(...upper), join(...lower)];
    return top.map((_, r) => (r <= row ? top[r] : bottom[r]));
  };

  const hasOtherFamily = (kid: number) =>
    chains[chainOf[kid]].some(member => member !== kid && above[member].some(family => !seenFamilies.has(family)));

  /** The children's strips from left to right. With a side, the person they are next to is on the other side. */
  const walkKids = (family: Family, side: -1 | 0 | 1): { left: Strip[]; right: Strip[] } => {
    const kids = family.kids.filter(kid => !seenChains.has(chainOf[kid]));
    const linked = kids.filter(hasOtherFamily);
    const plain = kids.filter(kid => !linked.includes(kid));
    const left: Strip[] = [];
    const right: Strip[] = [];
    const walk = (kid: number, to: -1 | 1) =>
      seenChains.has(chainOf[kid]) ? empty() : walkChain(chainOf[kid], { kid, family }, to);
    if (side !== 0) {
      const strips = [...plain, ...linked.slice(1), ...linked.slice(0, 1)].map(kid => walk(kid, side));
      if (side < 0) left.push(...strips.reverse());
      else right.push(...strips);
      return { left, right };
    }
    // One child whose partner has family of their own at each end, the rest between
    const first =
      linked.length > 1 || (linked.length && linked[0] === kids[0] && kids.length > 1) ? linked[0] : undefined;
    const last = linked.find(kid => kid !== first);
    const middle = kids.filter(kid => kid !== first && kid !== last);
    if (first != null) left.push(walk(first, -1));
    middle.forEach((kid, i) => {
      const to = i < middle.length / 2 && linked.includes(kid) ? -1 : 1;
      (to < 0 ? left : right).push(walk(kid, to));
    });
    if (last != null) right.push(walk(last, 1));
    return { left, right };
  };

  const walkChain = (chain: number, from: { kid?: number; family: Family } | null, side: -1 | 0 | 1): Strip => {
    seenChains.add(chain);
    if (from) seenFamilies.add(from.family);
    const people = chains[chain];
    // The partner goes on the outer side
    if (from?.kid != null && people.length === 2 && (side < 0 ? people[0] : people[1]) === from.kid) people.reverse();
    const row = rowOf[people[0]];
    const own = empty();
    own[row] = [...people];
    const position = (family: Family) =>
      family.source.reduce((sum, id) => sum + people.indexOf(id), 0) / family.source.length;
    const families = people
      .flatMap(member => below[member])
      .filter(family => !seenFamilies.has(family))
      .sort((a, b) => position(a) - position(b));
    const kids: Strip[] = [];
    let core = own;
    for (const family of families) {
      seenFamilies.add(family);
      const { left, right } = walkKids(family, 0);
      kids.push(...left, ...right);
      core = split(row, [...left, core, ...right], []);
    }
    core = split(row, [core], kids);
    const entered = from?.kid != null ? people.indexOf(from.kid) : (people.length - 1) / 2;
    const lefts: Strip[] = [];
    const rights: Strip[] = [];
    people.forEach((member, i) => {
      for (const family of above[member]) {
        if (seenFamilies.has(family)) continue;
        let to: -1 | 1 = i < entered ? -1 : i > entered ? 1 : side || 1;
        let strip = walkUp(family, to);
        // Coming up from a child, only one side is free further down
        const deep = strip.some((people, r) => r > row && people.length > 0);
        if (options.outer && deep && from && from.kid == null && side && side !== to) {
          to = side;
          strip = strip.map(people => [...people].reverse());
        }
        if (to < 0) lefts.unshift(strip);
        else rights.push(strip);
      }
    });
    // Someone's third partner, right after them
    for (const [a, b] of apart) {
      const other = people.includes(a) ? b : people.includes(b) ? a : undefined;
      if (other == null || seenChains.has(chainOf[other])) continue;
      const strip = walkChain(chainOf[other], null, side);
      if (side < 0) lefts.push(strip);
      else rights.unshift(strip);
    }
    return join(...lefts, core, ...rights);
  };

  /** A family reached from one of its children, all on one side of that child. */
  const walkUp = (family: Family, side: -1 | 1): Strip => {
    seenFamilies.add(family);
    const { left, right } = walkKids(family, side);
    const kids = side < 0 ? left : right;
    const parent = family.source[0];
    if (parent == null || seenChains.has(chainOf[parent])) return join(...kids);
    const top = walkChain(chainOf[parent], { family }, side);
    return side < 0
      ? split(family.row - 1, [...kids, top], [top, ...kids])
      : split(family.row - 1, [top, ...kids], [...kids, top]);
  };

  const strips: Strip[] = [walkChain(options.start, null, 0)];
  chains.forEach((_, chain) => {
    if (!seenChains.has(chain)) strips.push(walkChain(chain, null, 0));
  });
  return join(...strips);
}

/** How tangled the lines above one row are: crossings, then children of one family kept apart by others. */
function measureRow(families: Family[], at: number[]): number {
  const count = families.length;
  let cost = 0;
  const from: number[] = [];
  const low: number[] = [];
  const high: number[] = [];
  for (let i = 0; i < count; i++) {
    const { kids, source } = families[i];
    from.push(source.length ? (at[source[0]] + at[source[source.length - 1]]) / 2 : -1);
    low.push(at[kids[0]]);
    high.push(at[kids[0]]);
    for (let k = 1; k < kids.length; k++) {
      const spot = at[kids[k]];
      if (spot < low[i]) low[i] = spot;
      if (spot > high[i]) high[i] = spot;
    }
    cost += (high[i] - low[i] - kids.length + 1) * 0.05;
    if (from[i] < 0) continue;
    for (let j = 0; j < i; j++) {
      if (from[j] < 0) continue;
      // Most families are side by side, in the same order as their parents
      if (from[i] < from[j] ? high[i] < low[j] : high[j] < low[i]) continue;
      const way = from[i] - from[j];
      const others = families[j].kids;
      for (let k = 0; k < kids.length; k++) {
        const spot = at[kids[k]];
        for (let m = 0; m < others.length; m++) if (way * (spot - at[others[m]]) < 0) cost += 1;
      }
    }
  }
  return cost;
}

interface Ordered {
  rows: Strip;
  cost: number;
}

/**
 * For each couple, everyone reached from them without going through their children, and without going through their
 * parents: what has to move along when they swap places with another couple.
 */
function getBranchesOf({ families, chains, chainOf, rowOf }: Model): Set<number>[][] {
  const above: Family[][] = chains.map(() => []);
  const below: Family[][] = chains.map(() => []);
  for (const family of families) {
    for (const kid of new Set(family.kids.map(kid => chainOf[kid]))) above[kid].push(family);
    if (family.source.length) below[chainOf[family.source[0]]].push(family);
  }
  const reach = (start: number, first: Family[]) => {
    const seen = new Set([start]);
    const queue = [first];
    for (const next of queue) {
      for (const { source, kids } of next) {
        for (const id of [...source, ...kids]) {
          const chain = chainOf[id];
          if (seen.has(chain)) continue;
          seen.add(chain);
          queue.push([...above[chain], ...below[chain]]);
        }
      }
    }
    return seen;
  };
  const people = (reached: Set<number>) => new Set(rowOf.map((_, id) => id).filter(id => reached.has(chainOf[id])));
  return chains.map((_, chain) => [people(reach(chain, above[chain])), people(reach(chain, below[chain]))]);
}

/**
 * Tries every chain of a row in every place of that row, keeping what untangles most, until nothing helps. Swapping
 * whole branches as well finds more, but takes longer.
 */
function untangle(model: Model, start: Strip, swapping: boolean): Ordered {
  const { rowOf, chainOf, apart } = model;
  const rows = start.map(row => [...row]);
  const byRow: Family[][] = rows.map(() => []);
  for (const family of model.families) byRow[family.row]?.push(family);
  const at: number[] = rowOf.map(() => 0);
  const settle = (row: number[]) => {
    for (let i = 0; i < row.length; i++) at[row[i]] = i;
  };
  rows.forEach(settle);
  const reach = (row: number) =>
    apart.reduce((sum, [a, b]) => (rowOf[a] === row ? sum + (Math.abs(at[a] - at[b]) - 1) * 0.3 : sum), 0);
  const measure = (row: number) =>
    measureRow(byRow[row], at) + (row + 1 < rows.length ? measureRow(byRow[row + 1], at) : 0) + reach(row);
  const total = () => rows.reduce((sum, _, row) => sum + measureRow(byRow[row], at) + reach(row), 0);
  let branches: Set<number>[][] | undefined;
  /** Swaps two couples of a row, each with all their ancestors or all their descendants, where that helps. */
  const swapBranches = () => {
    let best = total();
    if (best < 1) return false;
    branches ??= getBranchesOf(model);
    let changed = false;
    for (const row of rows) {
      const chains = [...new Set(row.map(id => chainOf[id]))];
      for (let i = 0; i < chains.length; i++) {
        for (let j = i + 1; j < chains.length; j++) {
          for (const way of [0, 1]) {
            const [a, b] = [branches[chains[i]][way], branches[chains[j]][way]];
            if (a.size + b.size <= model.chains[chains[i]].length + model.chains[chains[j]].length) continue;
            if ([...a].some(id => b.has(id))) continue;
            const before = [...rows];
            before.forEach((people, r) => {
              const firstOf = (block: Set<number>) => people.findIndex(id => block.has(id));
              const starts = [firstOf(a), firstOf(b)].sort((one, other) => one - other);
              if (starts[0] < 0) return;
              const [left, right] = firstOf(a) < firstOf(b) ? [a, b] : [b, a];
              const others = (part: number[]) => part.filter(id => !a.has(id) && !b.has(id));
              rows[r] = [
                ...others(people.slice(0, starts[0])),
                ...people.filter(id => right.has(id)),
                ...others(people.slice(starts[0], starts[1])),
                ...people.filter(id => left.has(id)),
                ...others(people.slice(starts[1])),
              ];
            });
            rows.forEach(settle);
            const cost = total();
            if (cost < best - 1e-6) {
              best = cost;
              changed = true;
            } else {
              before.forEach((people, r) => {
                rows[r] = people;
              });
              rows.forEach(settle);
            }
          }
        }
      }
    }
    return changed;
  };
  for (let sweep = 0; sweep < 6; sweep++) {
    let changed = false;
    if (total() < 0.01) break;
    for (let r = 0; r < rows.length; r++) {
      let best = measure(r);
      if (best < 0.01) continue;
      for (const chain of new Set(rows[r].map(id => chainOf[id]))) {
        const people = rows[r].filter(id => chainOf[id] === chain);
        const rest = rows[r].filter(id => chainOf[id] !== chain);
        let found: number[] | undefined;
        for (let i = 0; i <= rest.length; i++) {
          // Not between two of a couple
          if (i > 0 && i < rest.length && chainOf[rest[i - 1]] === chainOf[rest[i]]) continue;
          for (const members of people.length > 1 ? [people, [...people].reverse()] : [people]) {
            const row = [...rest.slice(0, i), ...members, ...rest.slice(i)];
            settle(row);
            const cost = measure(r);
            if (cost < best - 1e-6) {
              best = cost;
              found = row;
            }
          }
        }
        if (found) {
          rows[r] = found;
          changed = true;
        }
        settle(rows[r]);
      }
    }
    if (!changed && !(swapping && swapBranches())) break;
  }
  return { rows, cost: total() };
}

/** Each row's people from left to right. */
function orderRows(model: Model, rootId?: string): Strip {
  const { ids, families, chainOf } = model;
  const root = Math.max(0, rootId ? ids.indexOf(rootId) : 0);
  const parents = families.find(family => family.kids.includes(root) && family.source.length);
  // Your parents' couple first: their two sides then get a side of the tree each
  const starts = [...new Set([parents ? chainOf[parents.source[0]] : chainOf[root], chainOf[root]])];
  let best: Ordered | undefined;
  const tried = new Set<string>();
  for (const start of starts) {
    for (const outer of [false, true]) {
      // Walking turns couples round, so each try gets its own
      const chains = model.chains.map(chain => [...chain]);
      const walked = walkOrder({ ...model, chains }, { start, outer });
      if (tried.has(walked.join('|'))) continue;
      tried.add(walked.join('|'));
      const next = untangle(model, walked, false);
      if (!best || next.cost < best.cost - 1e-6) best = next;
      if (best.cost < 1) return best.rows;
    }
  }
  return untangle(model, (best as Ordered).rows, true).rows;
}

// ── 4. Columns ──

/** Between people who aren't a couple or brothers and sisters, so families read apart. */
const FAMILY_GAP = 1.3;
/** This close to straight, in columns, a line is drawn straight. */
const HAIR = 0.1;
/** On each side of a line that only passes through a row. */
const PASS_GAP = 0.65;
/**
 * How wide each couple may stand: together, or far enough apart for the parents above them when both are only
 * children, so each hangs straight under their own.
 */
function getCoupleRoom({ families, rowOf, chains }: Model): (a: number, b: number) => number {
  const over: (Family | undefined)[] = rowOf.map(() => undefined);
  for (const family of families) if (family.kids.length === 1 && family.source.length) over[family.kids[0]] = family;
  const known = new Map<string, number>();
  const reach = (id: number): number => {
    const family = over[id];
    if (!family) return 0;
    const [a, b] = family.source;
    return ((b == null ? 0 : room(a, b)) + FAMILY_GAP) / 2;
  };
  const room = (a: number, b: number): number => {
    const key = a < b ? `${a} ${b}` : `${b} ${a}`;
    if (!known.has(key)) known.set(key, reach(a) && reach(b) ? Math.max(1, reach(a) + reach(b)) : 1);
    return known.get(key) as number;
  };
  for (const chain of chains) for (let i = 1; i < chain.length; i++) room(chain[i - 1], chain[i]);
  return room;
}

/**
 * Columns with parents over the middle of their children. Everyone moves a little towards that, then people too
 * close together are pushed apart, until it settles. An only child should be straight under their parents. With
 * more children the line down may land anywhere on the bar, so a wide family doesn't pull a couple apart.
 */
function placeColumns(model: Model, rows: Strip): number[] {
  const { ids, rowOf, families, chainOf } = model;
  const siblings = new Set<string>();
  for (const { kids } of families) for (const a of kids) for (const b of kids) siblings.add(`${a} ${b}`);
  const gap = (a: number, b: number) => {
    if (a >= ids.length || b >= ids.length) return PASS_GAP;
    return chainOf[a] === chainOf[b] || siblings.has(`${a} ${b}`) ? 1 : FAMILY_GAP;
  };
  const count = rowOf.length;
  // Where each person is when their row is packed
  const packed = new Float64Array(count);
  for (const row of rows)
    for (let i = 1; i < row.length; i++) packed[row[i]] = packed[row[i - 1]] + gap(row[i - 1], row[i]);
  const x = new Float64Array(count);
  for (const row of rows) for (const id of row) x[id] = packed[id] - packed[row[row.length - 1]] / 2;

  const pulls = families
    .filter(family => family.source.length)
    .map(({ source, kids }) => {
      const sorted = [...kids].sort((a, b) => packed[a] - packed[b]);
      const last = source.length - 1;
      return { a: source[0], b: source[last], first: sorted[0], last: sorted[sorted.length - 1] };
    });
  const roomOf = getCoupleRoom(model);
  const neighbours = rows.flatMap(row =>
    row.slice(1).map((b, i) => {
      const a = row[i];
      const couple = chainOf[a] === chainOf[b];
      const room = couple ? roomOf(a, b) : packed[b] - packed[a];
      return { a, b, couple, room, related: siblings.has(`${a} ${b}`) };
    }),
  );

  // Someone pulled from many sides takes smaller steps, or they would never settle
  const pulled = new Float64Array(count);
  for (const { a, b, first, last } of pulls) {
    for (const id of [a, b, first, last]) pulled[id] += first === last ? 1 : 0.3;
  }
  for (const { a, b, couple } of neighbours) for (const id of [a, b]) pulled[id] += couple ? 0.6 : 0.02;
  const pace = 1 / Math.max(2, ...pulled);

  const ahead = Float64Array.from(x);
  const force = new Float64Array(count);
  const sums = new Float64Array(count);
  const sizes = new Int32Array(count);
  const run = (steps: number, holdRow: number) => {
    let speed = 1;
    ahead.set(x);
    for (let step = 0; step < steps; step++) {
      force.fill(0);
      for (const { a, b, first, last } of pulls) {
        let off = (ahead[a] + ahead[b] - ahead[first] - ahead[last]) / 2;
        if (first !== last) {
          const slack = Math.max(0, (ahead[last] - ahead[first]) / 2 - 1) * 0.7;
          off = 0.3 * (Math.abs(off) > slack ? off - Math.sign(off) * slack : off * 0.02);
        }
        force[a] -= off / 2;
        force[b] -= off / 2;
        force[first] += off / 2;
        force[last] += off / 2;
      }
      for (const { a, b, couple, room, related } of neighbours) {
        const wide = ahead[b] - ahead[a] - room;
        if (wide <= 0) continue;
        const hold = couple ? 0.05 * wide + 0.25 * Math.max(0, wide - 1) : (related ? 0.01 : holdRow) * wide;
        force[a] += hold;
        force[b] -= hold;
      }
      const faster = (1 + Math.sqrt(1 + 4 * speed * speed)) / 2;
      const carry = (speed - 1) / faster;
      speed = faster;
      for (const row of rows) {
        // The nearest places in the same order with nobody too close: people who would be are averaged into a block
        let blocks = 0;
        for (const id of row) {
          let sum = ahead[id] + force[id] * pace - packed[id];
          let size = 1;
          while (blocks && sums[blocks - 1] / sizes[blocks - 1] > sum / size) {
            blocks--;
            sum += sums[blocks];
            size += sizes[blocks];
          }
          sums[blocks] = sum;
          sizes[blocks++] = size;
        }
        let next = 0;
        for (let block = 0; block < blocks; block++) {
          const start = sums[block] / sizes[block];
          for (let i = 0; i < sizes[block]; i++) {
            const id = row[next++];
            const value = start + packed[id];
            ahead[id] = value + carry * (value - x[id]);
            x[id] = value;
          }
        }
      }
    }
  };
  run(200, 0.01);
  // Then without pulling families together, so parents end up over the middle
  run(150, 0);
  // A line passing through a row a hair off where it goes next is straight
  for (let id = count - 1; id >= ids.length; id--) {
    const next = families.find(family => family.source[0] === id)?.kids[0];
    if (next != null && Math.abs(x[id] - x[next]) < HAIR) x[id] = x[next];
  }
  const left = Math.min(...x);
  return Array.from(x, value => Math.round((value - left) * 1000) / 1000);
}

// ── 5. Lines ──

/** One family's lines between two rows, before they have a height. */
interface Branch {
  family: Family;
  /** Where the line down starts. Undefined for brothers and sisters without parents on the map. */
  from?: number;
  kids: number[];
  left: number;
  right: number;
  /** How far down its bar is, from 0. */
  level: number;
  /** How many heights the bars around it share. */
  levels: number;
}

/** Lines closer than this, in columns, are read as one. */
const TOUCH = 0.12;

/** Lines crossed, or worse run together, when `upper`'s bar is above `lower`'s. */
function countCrossings(upper: Branch, lower: Branch): number {
  let count = 0;
  const inside = (x: number, branch: Branch) => x > branch.left && x < branch.right;
  if (lower.from != null) {
    if (inside(lower.from, upper)) count += 1;
    for (const kid of upper.kids) if (Math.abs(kid - lower.from) < TOUCH) count += 10;
  }
  for (const kid of upper.kids) if (inside(kid, lower)) count += 1;
  return count;
}

/** The families' bars above each row, at different heights where they would touch. */
function planBranches(model: Model, x: number[], rowCount: number): Branch[][] {
  const byRow: Branch[][] = Array.from({ length: rowCount }, () => []);
  for (const family of model.families) {
    const { source } = family;
    const middle = source.length ? source.reduce((sum, id) => sum + x[id], 0) / source.length : undefined;
    const kids = family.kids.map(kid => x[kid]);
    // A hair off a child is straight down to that child
    const hair = source.length > 1 ? HAIR : HAIR / 2;
    const from = middle != null ? (kids.find(kid => Math.abs(middle - kid) < hair) ?? middle) : undefined;
    const all = from == null ? kids : [...kids, from];
    byRow[family.row].push({
      family,
      from,
      kids,
      left: Math.min(...all),
      right: Math.max(...all),
      level: 0,
      levels: 1,
    });
  }
  for (const branches of byRow) {
    const bars = branches.filter(branch => branch.right > branch.left).sort((a, b) => a.left - b.left);
    const touch = (a: Branch, b: Branch) => a.left - TOUCH < b.right && b.left - TOUCH < a.right;
    // From the top down, each where it crosses least
    let order: Branch[] = [];
    for (const bar of bars) {
      let best = { cost: Infinity, order: [bar] };
      for (let i = 0; i <= order.length; i++) {
        const next = [...order.slice(0, i), bar, ...order.slice(i)];
        let cost = 0;
        for (let k = 0; k < next.length; k++) {
          if (k === i || !touch(next[k], bar)) continue;
          cost += k < i ? countCrossings(next[k], bar) : countCrossings(bar, next[k]);
        }
        if (cost < best.cost) best = { cost, order: next };
      }
      order = best.order;
    }
    order.forEach((bar, i) => {
      for (const other of order.slice(0, i)) {
        if (!touch(other, bar)) continue;
        bar.level = Math.max(bar.level, other.level + 1);
        // Straight down onto a child of the bar above would join the two: start a little to the side
        const { from } = bar;
        if (from == null || !other.kids.some(kid => Math.abs(kid - from) < TOUCH)) continue;
        bar.from = from + (bar.left + bar.right > from * 2 ? 1 : -1) * TOUCH * 1.5;
        bar.left = Math.min(bar.from, ...bar.kids);
        bar.right = Math.max(bar.from, ...bar.kids);
      }
    });
    // Bars that touch, directly or through others, share the space evenly
    const seen = new Set<Branch>();
    for (const bar of order) {
      if (seen.has(bar)) continue;
      const cluster = [bar];
      seen.add(bar);
      for (const next of cluster) {
        for (const other of order) {
          if (seen.has(other) || !touch(next, other)) continue;
          seen.add(other);
          cluster.push(other);
        }
      }
      const levels = Math.max(...cluster.map(item => item.level)) + 1;
      for (const item of cluster) item.levels = levels;
    }
  }
  return byRow;
}

export interface TreeMetrics {
  /** Width of a column. */
  col: number;
  /** Height of a row. */
  row: number;
  /** From a person down to where their name ends: a line from one parent starts there. */
  name: number;
  /** The same for you, drawn bigger. */
  rootName: number;
  /** From the row above, and to the row below, to the nearest a bar may be. */
  barTop: number;
  barBottom: number;
  /** Between two bars. */
  barStep: number;
}

export interface FamilyDrawing {
  positions: Map<string, Point>;
  segments: Segment[];
  /** From the first column to the last, and the first row to the last. */
  width: number;
  height: number;
}

interface Plan {
  model: Model;
  x: number[];
  rowCount: number;
}

function planFamily(memberIds: string[], ties: PersonTie[], rootId?: string): Plan {
  const model = buildModel(memberIds, ties, rootId);
  const rows = orderRows(model, rootId);
  return { model, x: placeColumns(model, rows), rowCount: rows.length };
}

/** Generation and column of each person: row 0 is the oldest generation, columns are one person wide. */
export function layoutFamily(memberIds: string[], ties: PersonTie[], rootId?: string): Map<string, GridSpot> {
  if (!memberIds.length) return new Map();
  const { model, x } = planFamily(memberIds, ties, rootId);
  return new Map(model.ids.map((id, i) => [id, { col: x[i], row: model.rowOf[i] }]));
}

/** Space left in an upright line where another family's line goes across, so the two don't look joined. */
const CROSS_GAP = 4;

/** From someone without a name under them down to the edge of their circle. */
const NO_NAME = 16;

/** Where everyone goes and the lines between them, with the first column and row at 0. */
export function drawFamily(
  memberIds: string[],
  ties: PersonTie[],
  metrics: TreeMetrics,
  rootId?: string,
  /** People drawn without a name: a line down starts right at their circle. */
  nameless: ReadonlySet<string> = new Set(),
): FamilyDrawing {
  if (!memberIds.length) return { positions: new Map(), segments: [], width: 0, height: 0 };
  const { model, x, rowCount } = planFamily(memberIds, ties, rootId);
  const { ids, rowOf, chains, apart, exes } = model;
  const branches = planBranches(model, x, rowCount);
  // Whole pixels: a thin line drawn between two comes out thicker or thinner than the next
  const px = (col: number) => Math.round(col * metrics.col);

  // Rows move apart when more bars share the space than fit
  const rowY: number[] = [0];
  for (let row = 1; row < rowCount; row++) {
    const levels = Math.max(1, ...branches[row].map(branch => branch.levels));
    const needed = metrics.barTop + metrics.barBottom + (levels - 1) * metrics.barStep;
    rowY.push(rowY[row - 1] + Math.max(metrics.row, needed));
  }
  const y = (id: number) => rowY[rowOf[id]];

  const across: (Segment & { of: unknown })[] = [];
  const upright: (Segment & { of: unknown })[] = [];
  const level = (of: unknown, x1: number, x2: number, at: number, broken = false) => {
    if (Math.abs(x1 - x2) > 0.5)
      across.push({ x1: Math.min(x1, x2), y1: at, x2: Math.max(x1, x2), y2: at, of, broken });
  };
  const drop = (of: unknown, at: number, y1: number, y2: number) => {
    if (y2 - y1 > 0.5) upright.push({ x1: at, y1, x2: at, y2, of });
  };

  for (const chain of chains) {
    for (let i = 1; i < chain.length; i++) {
      const [a, b] = [chain[i - 1], chain[i]];
      level(chain, px(x[a]), px(x[b]), y(b), hasPair(exes, a, b));
    }
  }
  // Partners with someone between them are joined over the heads
  const over = Math.min(metrics.barBottom - 6, metrics.row / 2);
  apart.forEach(([a, b], i) => {
    const side = Math.sign(x[b] - x[a]) * 6;
    const at = y(a) - over - (i % 2) * 5;
    level(apart[i], px(x[a]) + side, px(x[b]) - side, at, hasPair(exes, a, b));
    drop(apart[i], px(x[a]) + side, at, y(a));
    drop(apart[i], px(x[b]) - side, at, y(b));
  });

  branches.forEach((row, r) => {
    for (const { family, from, kids, left, right, level: at, levels } of row) {
      const bottom = rowY[r];
      const top = r > 0 ? rowY[r - 1] : bottom - metrics.barBottom - 20;
      const [high, low] = [top + metrics.barTop, bottom - metrics.barBottom];
      const step = levels > 1 ? Math.min(metrics.barStep, Math.max(0, low - high) / (levels - 1)) : 0;
      const bar = Math.round(r > 0 ? (high + low) / 2 + (at - (levels - 1) / 2) * step : low - at * 8);
      if (from != null) {
        const [parent] = family.source;
        let start = y(parent);
        // Under the name, not through it
        if (family.source.length === 1 && parent < ids.length) {
          const name = ids[parent] === rootId ? metrics.rootName : metrics.name;
          start += Math.min(nameless.has(ids[parent]) ? NO_NAME : name, bar - start);
        }
        if (right > left) {
          drop(family, px(from), start, bar);
        } else {
          drop(family, px(from), start, bottom);
          continue;
        }
      }
      level(family, px(left), px(right), bar);
      for (const kid of kids) drop(family, px(kid), bar, bottom);
    }
  });

  const segments: Segment[] = across.map(({ x1, y1, x2, y2, broken }) => ({
    x1,
    y1,
    x2,
    y2,
    ...(broken ? { broken } : {}),
  }));
  for (const line of upright) {
    const cuts = across
      .filter(bar => bar.of !== line.of && bar.x1 + 1 < line.x1 && bar.x2 - 1 > line.x1)
      .filter(bar => bar.y1 > line.y1 + CROSS_GAP && bar.y1 < line.y2 - CROSS_GAP)
      .map(bar => bar.y1)
      .sort((a, b) => a - b);
    let start = line.y1;
    for (const cut of cuts) {
      if (cut - CROSS_GAP > start) segments.push({ x1: line.x1, y1: start, x2: line.x1, y2: cut - CROSS_GAP });
      start = cut + CROSS_GAP;
    }
    if (line.y2 > start) segments.push({ x1: line.x1, y1: start, x2: line.x1, y2: line.y2 });
  }
  return {
    positions: new Map(ids.map((id, i) => [id, { x: px(x[i]), y: rowY[rowOf[i]] }])),
    segments,
    width: px(Math.max(...x)),
    height: rowY[rowCount - 1],
  };
}
