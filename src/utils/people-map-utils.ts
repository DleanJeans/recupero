import type { PersonContact, PersonGroup, PersonTie, TieKind } from '../types/person';

/** Stands for you in a tie and on the people map. */
export const ME_ID = 'me';

export const FEELINGS = [-2, -1, 0, 1, 2] as const;
export const FEELING_LABELS: Record<number, string> = { [-2]: 'Bad', [-1]: 'Tense', 0: 'Okay', 1: 'Good', 2: 'Great' };
/** Red through grey to green. */
export const FEELING_COLORS: Record<number, string> = {
  [-2]: '#f87171',
  [-1]: '#f6a7a7',
  0: '#8a8a8a',
  1: '#86e3a5',
  2: '#4ade80',
};
export const STRENGTHS = [1, 2, 3] as const;
export const STRENGTH_LABELS: Record<number, string> = { 1: 'Weak', 2: 'Medium', 3: 'Strong' };
/** Line width on the map by strength. */
export const STRENGTH_WIDTHS: Record<number, number> = { 1: 1.6, 2: 3.4, 3: 6 };
export const TIE_KIND_LABELS: Record<TieKind, string> = {
  parent: 'Parent',
  partner: 'Partner',
  sibling: 'Sibling',
  grandparent: 'Grandparent',
  'aunt-uncle': 'Aunt/Uncle',
  cousin: 'Cousin',
  'in-law': 'In-law',
  relative: 'Relative',
  friend: 'Friend',
  other: 'Other',
};
/** What one person is to another: a tie's kind, or the other end of a one-way kind. */
export type RelationChoice = TieKind | 'child' | 'grandchild' | 'niece-nephew';
/** The one-way kinds: what the other end of each is called. */
export const INVERSE_RELATIONS: Partial<Record<TieKind, RelationChoice>> = {
  parent: 'child',
  grandparent: 'grandchild',
  'aunt-uncle': 'niece-nephew',
};
export const RELATION_CHOICES: RelationChoice[] = [
  'parent',
  'child',
  'partner',
  'sibling',
  'grandparent',
  'grandchild',
  'aunt-uncle',
  'niece-nephew',
  'cousin',
  'in-law',
  'relative',
  'friend',
  'other',
];
export const RELATION_LABELS: Record<RelationChoice, string> = {
  ...TIE_KIND_LABELS,
  child: 'Child',
  grandchild: 'Grandchild',
  'niece-nephew': 'Niece/Nephew',
};
/** Kinds drawn as the family tree's plain lines (parent and partner) or implied by where people sit on it. */
export const FAMILY_KINDS: TieKind[] = [
  'parent',
  'partner',
  'sibling',
  'grandparent',
  'aunt-uncle',
  'cousin',
  'in-law',
  'relative',
];
/** Kinds that say which generation someone is in: how many rows the tie's A sits above its B. */
const GENERATIONS_ABOVE: Partial<Record<TieKind, number>> = {
  parent: 1,
  partner: 0,
  sibling: 0,
  grandparent: 2,
  'aunt-uncle': 1,
  cousin: 0,
};
/** Ties that say outright where someone sits. A grandparent, aunt or cousin tie only places who these don't reach. */
const DIRECT_KINDS: ReadonlySet<TieKind> = new Set(['parent', 'partner', 'sibling']);
/** Talks in this many days set how thick your own line to someone is. */
export const TALK_WINDOW_DAYS = 90;
/** People in no group sit in this slice of the friend circle. */
export const OTHERS_GROUP_ID = 'others';

export interface Point {
  x: number;
  y: number;
}

/** Talks logged with the person in the last 90 days. */
export function countRecentTalks(personId: string, contacts: PersonContact[], now: number): number {
  const since = now - TALK_WINDOW_DAYS * 86_400_000;
  return contacts.filter(contact => contact.personId === personId && contact.ts >= since && contact.ts <= now).length;
}

/** Fewer than 4 talks in 90 days is weak, 4 to 11 medium, 12 or more strong. */
export function getTalkStrength(talks: number): number {
  if (talks >= 12) return 3;
  if (talks >= 4) return 2;
  return 1;
}

export function findTie(ties: PersonTie[], x: string, y: string): PersonTie | undefined {
  return ties.find(tie => (tie.aId === x && tie.bId === y) || (tie.aId === y && tie.bId === x));
}

/** Every tie between the two: two people can be more than one thing to each other, like cousins and friends. */
export function findTies(ties: PersonTie[], x: string, y: string): PersonTie[] {
  return ties.filter(tie => (tie.aId === x && tie.bId === y) || (tie.aId === y && tie.bId === x));
}

/**
 * The ties after `saved` was added or changed. How two people get along and how strong that is belong to the pair,
 * so their other ties take them on, and one that now says the same thing as `saved` goes.
 */
export function withSharedFeeling(ties: PersonTie[], saved: PersonTie): PersonTie[] {
  const pair = new Set(findTies(ties, saved.aId, saved.bId).map(tie => tie.id));
  return ties.flatMap(tie => {
    if (tie.id === saved.id || !pair.has(tie.id)) return [tie];
    if (relationTo(tie, saved.aId) === relationTo(saved, saved.aId)) return [];
    const flipped = tie.aId !== saved.aId && saved.feelingBack != null;
    return [
      {
        ...tie,
        feeling: flipped ? (saved.feelingBack as number) : saved.feeling,
        feelingBack: flipped ? saved.feeling : saved.feelingBack,
        strength: saved.strength,
        strengthByHand: saved.strengthByHand,
      },
    ];
  });
}

/** A line between two people as seen from `fromId`: how they feel about the other, and the other way back. */
export interface MapLink {
  fromId: string;
  toId: string;
  feeling: number;
  /** Set only when the other person feels differently. */
  feelingBack?: number;
  strength: number;
  tie?: PersonTie;
}

/** A tie seen from one of its two people. */
export function orientTie(tie: PersonTie, fromId: string): MapLink {
  const toId = tie.aId === fromId ? tie.bId : tie.aId;
  const split = tie.feelingBack != null && tie.feelingBack !== tie.feeling;
  if (tie.aId === fromId) {
    return {
      fromId,
      toId,
      feeling: tie.feeling,
      feelingBack: split ? tie.feelingBack : undefined,
      strength: tie.strength,
      tie,
    };
  }
  return {
    fromId,
    toId,
    feeling: split ? (tie.feelingBack as number) : tie.feeling,
    feelingBack: split ? tie.feeling : undefined,
    strength: tie.strength,
    tie,
  };
}

/**
 * Your line to someone. Everyone in your list is someone you know, so there is a line even without a tie: grey
 * until you set how you get along. Its thickness follows how often you talk, unless the tie sets it by hand.
 */
export function getMyLink(personId: string, ties: PersonTie[], contacts: PersonContact[], now: number): MapLink {
  const tie = findTie(ties, ME_ID, personId);
  const talkStrength = getTalkStrength(countRecentTalks(personId, contacts, now));
  if (!tie) return { fromId: ME_ID, toId: personId, feeling: 0, strength: talkStrength };
  const link = orientTie(tie, ME_ID);
  return { ...link, strength: tie.strengthByHand ? tie.strength : talkStrength };
}

/** What the other person in the tie is to `viewerId`. */
export function relationTo(tie: PersonTie, viewerId: string): RelationChoice {
  return tie.aId === viewerId ? (INVERSE_RELATIONS[tie.kind] ?? tie.kind) : tie.kind;
}

/** What the other person is to `viewerId`: their Parent, Child, Partner... */
export function describeTieKind(tie: PersonTie, viewerId: string): string {
  return RELATION_LABELS[relationTo(tie, viewerId)];
}

/** A group as drawn on the map, with only people who still exist. */
export interface MapGroup {
  id: string;
  name: string;
  kind: 'family' | 'friends';
  mine: boolean;
  memberIds: string[];
}

/** Your family first, then the other groups oldest first, then everyone in no group. */
export function getMapGroups(groups: PersonGroup[], personIds: string[]): MapGroup[] {
  const exists = new Set(personIds);
  const sorted = [...groups].sort((a, b) => Number(!!b.mine) - Number(!!a.mine) || a.createdAt - b.createdAt);
  const result: MapGroup[] = sorted.map(group => ({
    id: group.id,
    name: group.name,
    kind: group.kind,
    mine: !!group.mine && group.kind === 'family',
    memberIds: group.memberIds.filter(id => exists.has(id)),
  }));
  const grouped = new Set(result.flatMap(group => group.memberIds));
  const others = personIds.filter(id => !grouped.has(id));
  if (others.length) {
    result.push({
      id: OTHERS_GROUP_ID,
      name: result.length ? 'Other people' : 'People',
      kind: 'friends',
      mine: false,
      memberIds: others,
    });
  }
  return result.filter(group => group.memberIds.length > 0);
}

/** The first group each person is in: where they sit on the map. */
export function getPrimaryGroups(mapGroups: MapGroup[]): Map<string, string> {
  const primary = new Map<string, string>();
  for (const group of mapGroups) for (const id of group.memberIds) if (!primary.has(id)) primary.set(id, group.id);
  return primary;
}

export function shareGroup(mapGroups: MapGroup[], a: string, b: string): boolean {
  return mapGroups.some(group => group.memberIds.includes(a) && group.memberIds.includes(b));
}

/** Another family (not yours): drawn as a small tree of its own. */
export function isOtherFamily(group: MapGroup | undefined): boolean {
  return !!group && group.kind === 'family' && !group.mine;
}

// ── Family layout ──

interface GridSpot {
  col: number;
  row: number;
}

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

/**
 * Generations and order of a family from its ties: row 0 is the oldest generation,
 * partners sit side by side, and parents sit over the middle of their children. Columns are one person wide.
 */
export function layoutFamily(memberIds: string[], ties: PersonTie[], rootId?: string): Map<string, GridSpot> {
  const members = new Set(memberIds);
  const links = withSharedParents(ties).filter(
    tie => members.has(tie.aId) && members.has(tie.bId) && tie.aId !== tie.bId && GENERATIONS_ABOVE[tie.kind] != null,
  );
  const gen = new Map<string, number>();
  const order: string[] = [];
  const starts = rootId && members.has(rootId) ? [rootId, ...memberIds] : memberIds;
  const place = (id: string, row: number) => {
    gen.set(id, row);
    order.push(id);
  };
  /** Puts the other end of a tie, with one end placed, on its row */
  const follow = (tie: PersonTie) => {
    const above = GENERATIONS_ABOVE[tie.kind] ?? 0;
    if (gen.has(tie.aId)) place(tie.bId, (gen.get(tie.aId) as number) + above);
    else place(tie.aId, (gen.get(tie.bId) as number) - above);
  };
  const opens = (tie: PersonTie) => gen.has(tie.aId) !== gen.has(tie.bId);
  for (const start of starts) {
    if (gen.has(start)) continue;
    let next = order.length;
    place(start, 0);
    for (;;) {
      while (next < order.length) {
        const id = order[next++];
        for (const tie of links) {
          if (DIRECT_KINDS.has(tie.kind) && (tie.aId === id || tie.bId === id) && opens(tie)) follow(tie);
        }
      }
      const jump = links.find(tie => !DIRECT_KINDS.has(tie.kind) && opens(tie));
      if (!jump) break;
      follow(jump);
    }
  }
  const minGen = Math.min(...gen.values());
  const rowCount = Math.max(...gen.values()) - minGen + 1;
  const rows: string[][] = Array.from({ length: rowCount }, () => []);
  for (const id of order) rows[(gen.get(id) as number) - minGen].push(id);

  const partnerOf = new Map<string, string>();
  for (const tie of links) {
    if (tie.kind !== 'partner' || gen.get(tie.aId) !== gen.get(tie.bId)) continue;
    if (partnerOf.has(tie.aId) || partnerOf.has(tie.bId)) continue;
    partnerOf.set(tie.aId, tie.bId);
    partnerOf.set(tie.bId, tie.aId);
  }
  const parentsOf = (id: string) => links.filter(tie => tie.kind === 'parent' && tie.bId === id).map(tie => tie.aId);
  const childrenOf = (id: string) => links.filter(tie => tie.kind === 'parent' && tie.aId === id).map(tie => tie.bId);
  // Two people with a child together sit side by side as well, set as partners or not
  for (const child of order) {
    const [a, b] = parentsOf(child);
    if (!a || !b || gen.get(a) !== gen.get(b) || partnerOf.has(a) || partnerOf.has(b)) continue;
    partnerOf.set(a, b);
    partnerOf.set(b, a);
  }

  // Sort a row by where each person's relatives sit in the row next to it. Partners move as one, the one with
  // relatives further left going left; someone who married in sits on the outer side.
  const sortBy = (row: string[], related: (id: string) => string[], ref: string[]) => {
    const own = new Map<string, number | undefined>();
    for (const id of row) {
      const near = related(id)
        .map(other => ref.indexOf(other))
        .filter(i => i >= 0);
      own.set(id, near.length ? near.reduce((a, b) => a + b, 0) / near.length : undefined);
    }
    const seen = new Set<string>();
    const units: { members: string[]; key: number }[] = [];
    row.forEach((id, index) => {
      if (seen.has(id)) return;
      const partner = partnerOf.get(id);
      const members = partner && row.includes(partner) && !seen.has(partner) ? [id, partner] : [id];
      members.forEach(member => seen.add(member));
      const keys = members.map(member => own.get(member)).filter(key => key != null);
      const key = keys.length ? keys.reduce((a, b) => a + b, 0) / keys.length : index;
      const inner = (member: string) => own.get(member) ?? key - 0.001;
      units.push({ members: [...members].sort((a, b) => inner(a) - inner(b)), key });
    });
    units.sort((a, b) => a.key - b.key);
    // Someone who married in sits on the side away from their partner's brothers and sisters
    const siblings = (id: string, unit?: { members: string[] }) =>
      !!unit && parentsOf(id).some(parent => unit.members.some(member => parentsOf(member).includes(parent)));
    units.forEach((unit, i) => {
      if (unit.members.length !== 2) return;
      const outsider = unit.members.find(member => own.get(member) == null);
      const blood = unit.members.find(member => own.get(member) != null);
      if (!outsider || !blood) return;
      const left = siblings(blood, units[i - 1]);
      const right = siblings(blood, units[i + 1]);
      if (left && !right) unit.members = [blood, outsider];
      else if (right && !left) unit.members = [outsider, blood];
    });
    return units.flatMap(unit => unit.members);
  };
  for (let r = 0; r < rows.length; r++) rows[r] = sortBy(rows[r], () => [], []);
  for (let sweep = 0; sweep < 4; sweep++) {
    for (let r = 1; r < rows.length; r++) rows[r] = sortBy(rows[r], parentsOf, rows[r - 1]);
    for (let r = rows.length - 2; r >= 0; r--) rows[r] = sortBy(rows[r], childrenOf, rows[r + 1]);
  }

  const col = new Map<string, number>();
  rows.forEach(row => row.forEach((id, index) => col.set(id, index)));
  // Push right so no two people in a row are closer than one column
  const spread = (row: string[]) => {
    for (let i = 1; i < row.length; i++) {
      const left = col.get(row[i - 1]) as number;
      if ((col.get(row[i]) as number) < left + 1) col.set(row[i], left + 1);
    }
  };
  const mean = (ids: string[]) => ids.reduce((sum, id) => sum + (col.get(id) as number), 0) / ids.length;
  for (let pass = 0; pass < 3; pass++) {
    // Parents over the middle of their children
    for (let r = rows.length - 2; r >= 0; r--) {
      const done = new Set<string>();
      for (const id of rows[r]) {
        if (done.has(id)) continue;
        const partner = partnerOf.get(id);
        const unit = partner && rows[r].includes(partner) ? [id, partner] : [id];
        unit.forEach(member => done.add(member));
        const kids = [...new Set(unit.flatMap(childrenOf))].filter(kid => col.has(kid));
        if (!kids.length) continue;
        const centre = mean(kids);
        const start = centre - (unit.length - 1) / 2;
        const ordered = [...unit].sort((a, b) => (col.get(a) as number) - (col.get(b) as number));
        ordered.forEach((member, i) => col.set(member, start + i));
      }
      spread(rows[r]);
    }
    // Children under the middle of their parents, unless that would cross what is left of them
    for (let r = 1; r < rows.length; r++) {
      const groups = new Map<string, string[]>();
      for (const id of rows[r]) {
        const parents = parentsOf(id).filter(parent => col.has(parent));
        if (!parents.length) continue;
        const key = [...parents].sort().join('+');
        groups.set(key, [...(groups.get(key) ?? []), id]);
      }
      for (const [key, kids] of groups) {
        const centre = mean(key.split('+'));
        const sorted = [...kids].sort((a, b) => (col.get(a) as number) - (col.get(b) as number));
        const start = centre - (sorted.length - 1) / 2;
        const shift = start - (col.get(sorted[0]) as number);
        // Only move right: moving left could overlap the family before. Partners move along.
        if (shift <= 0) continue;
        const moving = new Set(sorted);
        for (const kid of sorted) {
          const partner = partnerOf.get(kid);
          if (partner && rows[r].includes(partner)) moving.add(partner);
        }
        for (const id of moving) col.set(id, (col.get(id) as number) + shift);
      }
      spread(rows[r]);
    }
  }
  const minCol = Math.min(...col.values());
  const spots = new Map<string, GridSpot>();
  rows.forEach((row, r) => row.forEach(id => spots.set(id, { col: (col.get(id) as number) - minCol, row: r })));
  return spots;
}

/** Everyone below these people through parent ties (their children, grandchildren...). */
export function getDescendants(parentIds: Iterable<string>, ties: PersonTie[]): Set<string> {
  const found = new Set<string>();
  const queue = [...parentIds];
  while (queue.length) {
    const id = queue.shift() as string;
    for (const tie of ties) {
      if (tie.kind === 'parent' && tie.aId === id && !found.has(tie.bId)) {
        found.add(tie.bId);
        queue.push(tie.bId);
      }
    }
  }
  return found;
}

/** Your family for the tree: your family group and everyone linked to you by family ties that place them on it. */
export function getMyFamilyIds(mapGroups: MapGroup[], ties: PersonTie[]): string[] {
  const ids = new Set<string>([ME_ID, ...(mapGroups.find(group => group.mine)?.memberIds ?? [])]);
  const queue = [...ids];
  while (queue.length) {
    const id = queue.shift() as string;
    for (const tie of ties) {
      if (GENERATIONS_ABOVE[tie.kind] == null) continue;
      if (tie.aId !== id && tie.bId !== id) continue;
      const other = tie.aId === id ? tie.bId : tie.aId;
      if (!ids.has(other)) {
        ids.add(other);
        queue.push(other);
      }
    }
  }
  return [...ids];
}

// ── Map layouts ──

export interface MapSector {
  groupId: string;
  name: string;
  /** Where the slice starts, in radians. */
  start: number;
  /** Middle of the slice, in radians. */
  mid: number;
}

/** "+N": people of a group not shown yet. */
export interface MapBubble {
  groupId: string;
  x: number;
  y: number;
  count: number;
}

/** A dashed box around another family's small tree. */
export interface MapBox {
  groupId: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** "+N ▾" under someone whose children are folded away. */
export interface MapFold {
  personId: string;
  x: number;
  y: number;
  count: number;
}

export interface MapLayout {
  positions: Map<string, Point>;
  width: number;
  height: number;
  center?: Point;
  sectors: MapSector[];
  bubbles: MapBubble[];
  boxes: MapBox[];
  folds: MapFold[];
}

const TREE_COL = 92;
const TREE_ROW = 120;
const TREE_PAD = 70;
const BOX_PAD = 34;
const MINI_COL = 42;
const MINI_ROW = 48;
/** Friend circle rings by how strong your line to them is. */
export const CIRCLE_RADII: Record<number, number> = { 3: 72, 2: 118, 1: 162 };
const CIRCLE_BUBBLE = 176;
const CIRCLE_LABEL = 204;
const CIRCLE_HALF = 260;

/** Placed family members as points, from grid spots. */
function placeSpots(spots: Map<string, GridSpot>, x0: number, y0: number, colWidth: number, rowHeight: number) {
  const points = new Map<string, Point>();
  for (const [id, spot] of spots) points.set(id, { x: x0 + spot.col * colWidth, y: y0 + spot.row * rowHeight });
  return points;
}

/**
 * The family tree: your family laid out by generation with you in it, and every other family you know as its own
 * small tree to the right. Folded people hide everyone below them.
 */
export function buildTreeLayout(mapGroups: MapGroup[], ties: PersonTie[], folded: ReadonlySet<string>): MapLayout {
  const family = getMyFamilyIds(mapGroups, ties);
  const hidden = getDescendants(
    [...folded].filter(id => family.includes(id)),
    withSharedParents(ties),
  );
  const visible = family.filter(id => !hidden.has(id));
  const spots = layoutFamily(visible, ties, ME_ID);
  const positions = placeSpots(spots, TREE_PAD, TREE_PAD, TREE_COL, TREE_ROW);
  const folds: MapFold[] = [];
  for (const id of folded) {
    const point = positions.get(id);
    if (!point) continue;
    const count = getDescendants([id], ties).size;
    if (count) folds.push({ personId: id, x: point.x, y: point.y + 62, count });
  }
  const boxes: MapBox[] = [];
  const meRow = spots.get(ME_ID)?.row ?? 0;
  let right = Math.max(...[...positions.values()].map(point => point.x)) + TREE_COL / 2;
  for (const group of mapGroups) {
    if (!isOtherFamily(group)) continue;
    const ids = group.memberIds.filter(id => !positions.has(id));
    if (!ids.length) continue;
    const own = layoutFamily(ids, ties);
    const rowCount = Math.max(...[...own.values()].map(spot => spot.row)) + 1;
    const cols = Math.max(...[...own.values()].map(spot => spot.col));
    // Their youngest row lines up with yours
    const rowOffset = Math.max(0, meRow - (rowCount - 1));
    const x0 = right + BOX_PAD + 50;
    const points = placeSpots(own, x0, TREE_PAD + rowOffset * TREE_ROW, TREE_COL, TREE_ROW);
    for (const [id, point] of points) positions.set(id, point);
    const width = cols * TREE_COL + BOX_PAD * 2;
    const height = (rowCount - 1) * TREE_ROW + BOX_PAD * 2 + 20;
    boxes.push({
      groupId: group.id,
      name: group.name,
      x: x0 - BOX_PAD,
      y: TREE_PAD + rowOffset * TREE_ROW - BOX_PAD,
      width,
      height,
    });
    right = x0 - BOX_PAD + width;
  }
  const xs = [...positions.values()].map(point => point.x);
  const ys = [...positions.values()].map(point => point.y);
  return {
    positions,
    width: Math.max(...xs, right) + TREE_PAD,
    height: Math.max(...ys) + TREE_PAD + 40,
    sectors: [],
    bubbles: [],
    boxes,
    folds,
  };
}

/**
 * The friend circle: you in the middle, one slice per group, people closer to the middle the stronger your line.
 * Each group shows its closest people (5, or 3 when there are more than 30 people) and a "+N" bubble for the rest,
 * until the group is opened. Another family is drawn as a small tree in its slice.
 */
export function buildCircleLayout(
  mapGroups: MapGroup[],
  ties: PersonTie[],
  myStrength: (personId: string) => number,
  opened: ReadonlySet<string>,
): MapLayout {
  const c = CIRCLE_HALF;
  const positions = new Map<string, Point>([[ME_ID, { x: c, y: c }]]);
  const placed = new Set<string>([ME_ID]);
  const total = new Set(mapGroups.flatMap(group => group.memberIds)).size;
  const cap = total > 30 ? 3 : 5;
  const plans = mapGroups
    .map(group => {
      const members = group.memberIds.filter(id => !placed.has(id));
      members.forEach(id => placed.add(id));
      if (!members.length) return null;
      if (isOtherFamily(group)) return { group, members, shown: members, hidden: 0, tree: true, weight: 4.5 };
      const open = opened.has(group.id);
      const sorted = [...members].sort((a, b) => myStrength(b) - myStrength(a));
      const shown = open ? sorted : sorted.slice(0, cap);
      const hidden = members.length - shown.length;
      return {
        group,
        members,
        shown,
        hidden,
        tree: false,
        weight: Math.max(2, shown.length + (hidden ? 1 : 0)) * (open ? 1.25 : 1),
      };
    })
    .filter(plan => plan != null);
  const sectors: MapSector[] = [];
  const bubbles: MapBubble[] = [];
  const boxes: MapBox[] = [];
  const weights = plans.reduce((sum, plan) => sum + plan.weight, 0);
  let angle = plans.length ? -Math.PI / 2 - (plans[0].weight / weights) * Math.PI : 0;
  for (const plan of plans) {
    const span = (plan.weight / weights) * Math.PI * 2;
    const mid = angle + span / 2;
    if (plans.length > 1) sectors.push({ groupId: plan.group.id, name: plan.group.name, start: angle, mid });
    if (plan.tree) {
      const spots = layoutFamily(plan.members, ties);
      const cols = Math.max(...[...spots.values()].map(spot => spot.col));
      const rows = Math.max(...[...spots.values()].map(spot => spot.row));
      const cx = c + Math.cos(mid) * 140;
      const cy = c + Math.sin(mid) * 140;
      const x0 = cx - (cols * MINI_COL) / 2;
      const y0 = cy - (rows * MINI_ROW) / 2;
      for (const [id, point] of placeSpots(spots, x0, y0, MINI_COL, MINI_ROW)) positions.set(id, point);
      const width = cols * MINI_COL + 64;
      const height = rows * MINI_ROW + 76;
      boxes.push({
        groupId: plan.group.id,
        name: plan.group.name,
        x: cx - width / 2,
        y: cy - height / 2,
        width,
        height,
      });
    } else {
      const slots = plan.shown.length + (plan.hidden ? 1 : 0);
      let last: number | null = null;
      let flip = 1;
      plan.shown.forEach((id, i) => {
        const a = angle + ((i + 0.5) / slots) * span;
        const base = CIRCLE_RADII[Math.min(3, Math.max(1, myStrength(id)))];
        let r = base;
        // Neighbours on the same ring step in and out so names don't touch
        if (last === base) {
          r += flip * 20;
          flip = -flip;
        } else flip = 1;
        last = base;
        positions.set(id, { x: c + Math.cos(a) * r, y: c + Math.sin(a) * r });
      });
      if (plan.hidden) {
        const a = angle + ((slots - 0.5) / slots) * span;
        bubbles.push({
          groupId: plan.group.id,
          x: c + Math.cos(a) * CIRCLE_BUBBLE,
          y: c + Math.sin(a) * CIRCLE_BUBBLE,
          count: plan.hidden,
        });
      }
    }
    angle += span;
  }
  return { positions, width: c * 2, height: c * 2, center: { x: c, y: c }, sectors, bubbles, boxes, folds: [] };
}

/** Where a slice's name goes, and which way the text runs from there so it stays inside the circle. */
export function getSectorLabel(sector: MapSector, center: Point): Point & { align: 'left' | 'center' | 'right' } {
  const cos = Math.cos(sector.mid);
  return {
    x: center.x + cos * CIRCLE_LABEL,
    y: center.y + Math.sin(sector.mid) * (CIRCLE_LABEL - 4),
    align: cos > 0.4 ? 'right' : cos < -0.4 ? 'left' : 'center',
  };
}

// ── Lines ──

export interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * The family tree's plain lines: couples (partners, or two with a child together) joined side by side, and one drop
 * from each set of parents to a bar over their children.
 */
export function getClassicSegments(
  positions: Map<string, Point>,
  ties: PersonTie[],
  keep: (personId: string) => boolean,
): Segment[] {
  const ok = (id: string) => positions.has(id) && keep(id);
  const at = (id: string) => positions.get(id) as Point;
  const segments: Segment[] = [];
  const all = withSharedParents(ties);
  for (const tie of all) {
    if (tie.kind !== 'partner' || !ok(tie.aId) || !ok(tie.bId)) continue;
    const a = at(tie.aId);
    const b = at(tie.bId);
    if (Math.abs(a.y - b.y) < 1) segments.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
  }
  const parentsOf = new Map<string, string[]>();
  for (const tie of all) {
    if (tie.kind !== 'parent' || !ok(tie.aId) || !ok(tie.bId)) continue;
    if (at(tie.bId).y <= at(tie.aId).y) continue;
    parentsOf.set(tie.bId, [...(parentsOf.get(tie.bId) ?? []), tie.aId]);
  }
  const families = new Map<string, string[]>();
  for (const [kid, parents] of parentsOf) {
    const key = [...parents].sort().join('+');
    families.set(key, [...(families.get(key) ?? []), kid]);
  }
  for (const [key, kids] of families) {
    const parents = key.split('+').map(at);
    const ox = parents.reduce((sum, point) => sum + point.x, 0) / parents.length;
    const oy = Math.max(...parents.map(point => point.y));
    const couple = key.split('+');
    const joined = ties.some(tie => tie.kind === 'partner' && couple.includes(tie.aId) && couple.includes(tie.bId));
    if (!joined && parents.length > 1 && parents.every(point => Math.abs(point.y - oy) < 1)) {
      const across = parents.map(point => point.x);
      segments.push({ x1: Math.min(...across), y1: oy, x2: Math.max(...across), y2: oy });
    }
    const ky = Math.min(...kids.map(kid => at(kid).y));
    const bar = oy + (ky - oy) * (parents.length > 1 ? 0.5 : 0.42);
    const xs = [...kids.map(kid => at(kid).x), ox];
    segments.push({ x1: ox, y1: oy, x2: ox, y2: bar });
    const left = Math.min(...xs);
    const right = Math.max(...xs);
    if (right - left > 0.5) segments.push({ x1: left, y1: bar, x2: right, y2: bar });
    for (const kid of kids) segments.push({ x1: at(kid).x, y1: bar, x2: at(kid).x, y2: at(kid).y });
  }
  return segments;
}

export type LinesFilter = 'mine' | 'group' | 'all';

export interface MapLine {
  key: string;
  /** The tie to open when the line is tapped (none for your line to someone you haven't set yet). */
  tieId?: string;
  fromId: string;
  toId: string;
  feeling: number;
  feelingBack?: number;
  strength: number;
  /** A plain dashed line: friends between two families on the family tree. */
  dashed: boolean;
  /** Faded while someone else is tapped. */
  dim: boolean;
}

interface MapLinesInput {
  mode: 'tree' | 'circle';
  filter: LinesFilter;
  focusId?: string;
  positions: Map<string, Point>;
  ties: PersonTie[];
  mapGroups: MapGroup[];
  myLink: (personId: string) => MapLink;
}

/**
 * Which lines to draw. Friend circle: your line to everyone, plus the ties the filter asks for. Family tree: only
 * dashed lines between friends; its family lines are the plain ones. A tapped person shows all their ties in
 * colour and fades the rest.
 */
export function getMapLines({ mode, filter, focusId, positions, ties, mapGroups, myLink }: MapLinesInput): MapLine[] {
  const lines: MapLine[] = [];
  const focus = focusId && positions.has(focusId) ? focusId : undefined;
  const touches = (a: string, b: string) => !!focus && (a === focus || b === focus);
  const groupOf = getPrimaryGroups(mapGroups);
  const groupById = new Map(mapGroups.map(group => [group.id, group]));
  if (mode === 'circle') {
    for (const id of positions.keys()) {
      if (id === ME_ID) continue;
      const link = myLink(id);
      lines.push({
        key: `me-${id}`,
        tieId: link.tie?.id,
        fromId: ME_ID,
        toId: id,
        feeling: link.feeling,
        feelingBack: link.feelingBack,
        strength: link.strength,
        dashed: false,
        dim: !!focus && !touches(ME_ID, id),
      });
    }
  }
  const drawn = new Set<string>();
  for (const tie of ties) {
    if (!positions.has(tie.aId) || !positions.has(tie.bId)) continue;
    if (mode === 'circle' && (tie.aId === ME_ID || tie.bId === ME_ID)) continue;
    // One line per pair, however many things they are to each other
    const pair = [tie.aId, tie.bId].sort().join(' ');
    if (drawn.has(pair)) continue;
    drawn.add(pair);
    const hit = touches(tie.aId, tie.bId);
    const link = orientTie(tie, tie.aId);
    const line: MapLine = {
      key: tie.id,
      tieId: tie.id,
      fromId: tie.aId,
      toId: tie.bId,
      feeling: link.feeling,
      feelingBack: link.feelingBack,
      strength: tie.strength,
      dashed: false,
      dim: !!focus && !hit,
    };
    const family = findTies(ties, tie.aId, tie.bId).some(other => FAMILY_KINDS.includes(other.kind));
    if (mode === 'tree') {
      if (hit) lines.push(line);
      else if (!family) lines.push({ ...line, dashed: true });
      continue;
    }
    const sameGroup = groupOf.get(tie.aId) === groupOf.get(tie.bId);
    const inSmallTree = family && sameGroup && isOtherFamily(groupById.get(groupOf.get(tie.aId) ?? ''));
    const wanted = filter === 'all' || (filter === 'group' && shareGroup(mapGroups, tie.aId, tie.bId));
    if (hit || (wanted && !inSmallTree)) lines.push(line);
  }
  // Faded lines first, so the tapped person's lines sit on top
  return lines.sort((a, b) => Number(b.dim) - Number(a.dim));
}

/** Short dashes along a line, for drawing it dashed with plain views. */
export function getDashes(from: Point, to: Point, dash = 5, gap = 5): Segment[] {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  if (length === 0) return [];
  const ux = (to.x - from.x) / length;
  const uy = (to.y - from.y) / length;
  const dashes: Segment[] = [];
  for (let d = 0; d < length; d += dash + gap) {
    const end = Math.min(length, d + dash);
    dashes.push({ x1: from.x + ux * d, y1: from.y + uy * d, x2: from.x + ux * end, y2: from.y + uy * end });
  }
  return dashes;
}

/** Scale and shift that fit the points in a window of this size, centred. */
export function fitPoints(
  points: Point[],
  view: { width: number; height: number },
  options: { padding: number; minScale: number; maxScale: number },
): { scale: number; tx: number; ty: number } {
  if (!points.length || view.width <= 0 || view.height <= 0) return { scale: 1, tx: 0, ty: 0 };
  const minX = Math.min(...points.map(point => point.x)) - options.padding;
  const maxX = Math.max(...points.map(point => point.x)) + options.padding;
  const minY = Math.min(...points.map(point => point.y)) - options.padding;
  const maxY = Math.max(...points.map(point => point.y)) + options.padding;
  const scale = Math.min(
    options.maxScale,
    Math.max(options.minScale, Math.min(view.width / (maxX - minX), view.height / (maxY - minY))),
  );
  return {
    scale,
    tx: view.width / 2 - ((minX + maxX) / 2) * scale,
    ty: view.height / 2 - ((minY + maxY) / 2) * scale,
  };
}
