import type { PersonContact, PersonGroup, PersonTie, TieKind } from '../types/person';
import {
  drawFamily,
  type FamilyDrawing,
  GENERATIONS_ABOVE,
  type Point,
  type Segment,
  type TreeMetrics,
  withSharedParents,
} from './family-layout';
import { findMissingRelatives, type MissingPerson, type MissingRelatives } from './missing-relatives';

export type { Point, Segment } from './family-layout';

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
  'ex-partner': 'Ex-partner',
  sibling: 'Sibling',
  'step-sibling': 'Step sibling',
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
  'ex-partner',
  'sibling',
  'step-sibling',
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
/** One takes the place of the other: after a divorce a partner is an ex-partner, not both. */
const REPLACES: Partial<Record<RelationChoice, RelationChoice>> = {
  partner: 'ex-partner',
  'ex-partner': 'partner',
  sibling: 'step-sibling',
  'step-sibling': 'sibling',
};
export const replacesRelation = (relation: RelationChoice, old: RelationChoice) => REPLACES[relation] === old;
/** Kinds drawn as the family tree's plain lines (parents and couples) or implied by where people sit on it. */
export const FAMILY_KINDS: TieKind[] = [
  'parent',
  'partner',
  'ex-partner',
  'sibling',
  'step-sibling',
  'grandparent',
  'aunt-uncle',
  'cousin',
  'in-law',
  'relative',
];
/** Talks in this many days set how thick your own line to someone is. */
export const TALK_WINDOW_DAYS = 90;
/** People in no group sit in this slice of the friend circle. */
export const OTHERS_GROUP_ID = 'others';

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

// ── Families ──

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

/**
 * Everyone hidden when these people are folded: all below them, and who is only on the tree through those, like a
 * child's partner.
 */
export function getFolded(family: string[], folded: Iterable<string>, ties: PersonTie[]): Set<string> {
  const from = [...folded];
  const hidden = getDescendants(from, withSharedParents(ties));
  if (!hidden.size) return hidden;
  const reach = (skip: ReadonlySet<string>) => {
    const seen = new Set([ME_ID, ...from].filter(id => !skip.has(id)));
    for (const id of seen) {
      for (const tie of ties) {
        if (GENERATIONS_ABOVE[tie.kind] == null || (tie.aId !== id && tie.bId !== id)) continue;
        const other = tie.aId === id ? tie.bId : tie.aId;
        if (!skip.has(other)) seen.add(other);
      }
    }
    return seen;
  };
  const before = reach(new Set());
  const after = reach(hidden);
  for (const id of family) if (before.has(id) && !after.has(id)) hidden.add(id);
  return hidden;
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
  /** The plain lines of the family trees: couples, and parents down to their children. */
  segments: Segment[];
  width: number;
  height: number;
  center?: Point;
  sectors: MapSector[];
  bubbles: MapBubble[];
  boxes: MapBox[];
  folds: MapFold[];
  /** Relatives the family tree needs but nobody added, drawn dashed. They have a position too. */
  missing: MissingPerson[];
}

const TREE: TreeMetrics = { col: 92, row: 120, name: 37, rootName: 42, barTop: 46, barBottom: 30, barStep: 14 };
/**
 * The same tree when it is turned on its side: the columns run down the screen, so they can sit closer (but halfway
 * between two stays under the upper name, for the line to their children), and a line from one parent starts at
 * their circle, not under a name.
 */
const SIDE_TREE: TreeMetrics = { ...TREE, col: 76, name: 16, rootName: 21 };
/** Extra room on each side of another family's box once turned, so its names stay inside. */
const BOX_NAME_ROOM = 18;
/** Another family's small tree in the friend circle. */
const MINI: TreeMetrics = { col: 42, row: 48, name: 16, rootName: 16, barTop: 18, barBottom: 18, barStep: 5 };
const TREE_PAD = 70;
const BOX_PAD = 34;
/** Friend circle rings by how strong your line to them is. */
export const CIRCLE_RADII: Record<number, number> = { 3: 72, 2: 118, 1: 162 };
const CIRCLE_BUBBLE = 176;
const CIRCLE_LABEL = 204;
const CIRCLE_HALF = 260;

/** Adds a drawn family to the map with its top left at x0, y0. */
function placeDrawing(map: Pick<MapLayout, 'positions' | 'segments'>, drawing: FamilyDrawing, x0: number, y0: number) {
  for (const [id, point] of drawing.positions) map.positions.set(id, { x: x0 + point.x, y: y0 + point.y });
  for (const { x1, y1, x2, y2, broken } of drawing.segments) {
    const moved = { x1: x0 + x1, y1: y0 + y1, x2: x0 + x2, y2: y0 + y2 };
    map.segments.push(broken ? { ...moved, broken } : moved);
  }
}

/**
 * The family tree: your family laid out by generation with you in it, and every other family you know as its own
 * small tree to the right. Folded people hide everyone below them.
 */
export function buildTreeLayout(
  mapGroups: MapGroup[],
  ties: PersonTie[],
  folded: ReadonlySet<string>,
  sideways = false,
): MapLayout {
  const metrics = sideways ? SIDE_TREE : TREE;
  const family = getMyFamilyIds(mapGroups, ties);
  // Folding follows the lines through missing relatives too
  const whole = findMissingRelatives(family, ties);
  const wholeIds = [...family, ...whole.people.map(person => person.id)];
  const wholeTies = [...ties, ...whole.ties];
  const getHidden = (from: string[]) => getFolded(wholeIds, from, wholeTies);
  const hidden = getHidden([...folded].filter(id => family.includes(id)));
  const missing: MissingPerson[] = [];
  const draw = (ids: string[], rootId?: string) => {
    const found = findMissingRelatives(ids, ties);
    const missingIds = found.people.map(person => person.id);
    missing.push(...found.people);
    return drawFamily([...ids, ...missingIds], [...ties, ...found.ties], metrics, rootId, new Set(missingIds));
  };
  const mine = draw(
    family.filter(id => !hidden.has(id)),
    ME_ID,
  );
  const map = { positions: new Map<string, Point>(), segments: [] as Segment[] };
  placeDrawing(map, mine, TREE_PAD, TREE_PAD);
  const { positions, segments } = map;
  const folds: MapFold[] = [];
  for (const id of folded) {
    const point = positions.get(id);
    if (!point) continue;
    const below = getHidden([id]);
    const count = family.filter(other => below.has(other)).length;
    if (count) folds.push({ personId: id, x: point.x, y: point.y + 62, count });
  }
  const boxes: MapBox[] = [];
  const meY = positions.get(ME_ID)?.y ?? TREE_PAD;
  let right = TREE_PAD + mine.width + metrics.col / 2;
  for (const group of mapGroups) {
    if (!isOtherFamily(group)) continue;
    const ids = group.memberIds.filter(id => !positions.has(id));
    if (!ids.length) continue;
    const own = draw(ids);
    // Their youngest row lines up with yours
    const y0 = Math.max(TREE_PAD, meY - own.height);
    const x0 = right + BOX_PAD + 50;
    placeDrawing(map, own, x0, y0);
    const width = own.width + BOX_PAD * 2;
    boxes.push({
      groupId: group.id,
      name: group.name,
      x: x0 - BOX_PAD,
      y: y0 - BOX_PAD,
      width,
      height: own.height + BOX_PAD * 2 + 20,
    });
    right = x0 - BOX_PAD + width;
  }
  const xs = [...positions.values()].map(point => point.x);
  const ys = [...positions.values()].map(point => point.y);
  return {
    positions,
    segments,
    width: Math.max(...xs, right) + TREE_PAD,
    height: Math.max(...ys) + TREE_PAD + 40,
    sectors: [],
    bubbles: [],
    boxes,
    folds,
    missing,
  };
}

/** Where these people are on the map, with the missing relatives right above them. */
export function getPointsOf({ positions, missing }: MapLayout, ids: string[]): Point[] {
  const above = missing.filter(person => person.childIds.some(id => ids.includes(id))).map(person => person.id);
  return [...ids, ...above].map(id => positions.get(id)).filter(point => point != null);
}

export interface MissingSpot {
  person: MissingPerson;
  relatives: MissingRelatives;
  /** The other family whose tree they are on. Whoever takes their place joins it, or wouldn't be drawn there. */
  groupId?: string;
}

/** A dashed person of the family tree by id. None when the ties have changed since and nobody is missing there. */
export function findMissingSpot(missingId: string, mapGroups: MapGroup[], ties: PersonTie[]): MissingSpot | undefined {
  const family = getMyFamilyIds(mapGroups, ties);
  const trees: { ids: string[]; groupId?: string }[] = [
    { ids: family },
    ...mapGroups
      .filter(isOtherFamily)
      .map(group => ({ ids: group.memberIds.filter(id => !family.includes(id)), groupId: group.id })),
  ];
  for (const { ids, groupId } of trees) {
    const relatives = findMissingRelatives(ids, ties);
    const person = relatives.people.find(one => one.id === missingId);
    if (person) return { person, relatives, groupId };
  }
  return undefined;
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
  const segments: Segment[] = [];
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
      const own = drawFamily(plan.members, ties, MINI);
      const cx = c + Math.cos(mid) * 140;
      const cy = c + Math.sin(mid) * 140;
      placeDrawing({ positions, segments }, own, Math.round(cx - own.width / 2), Math.round(cy - own.height / 2));
      const width = own.width + 64;
      const height = own.height + 76;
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
  return {
    positions,
    segments,
    width: c * 2,
    height: c * 2,
    center: { x: c, y: c },
    sectors,
    bubbles,
    boxes,
    folds: [],
    missing: [],
  };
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
  /** A plain dashed line: friends, or relatives in two separate trees, on the family tree. */
  dashed: boolean;
  /** Ex-partners: their line has gaps, in its own colours. */
  broken?: boolean;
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
 * dashed lines between friends or between two separate trees; its family lines are the plain ones. A tapped person shows all their ties in
 * colour and fades the rest.
 */
export function getMapLines({ mode, filter, focusId, positions, ties, mapGroups, myLink }: MapLinesInput): MapLine[] {
  const lines: MapLine[] = [];
  const focus = focusId && positions.has(focusId) ? focusId : undefined;
  const touches = (a: string, b: string) => !!focus && (a === focus || b === focus);
  const groupOf = getPrimaryGroups(mapGroups);
  const groupById = new Map(mapGroups.map(group => [group.id, group]));
  const mine = new Set(mode === 'tree' ? getMyFamilyIds(mapGroups, ties) : []);
  const treeOf = (id: string) =>
    mine.has(id) ? '' : mapGroups.find(g => isOtherFamily(g) && g.memberIds.includes(id))?.id;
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
    const kinds = findTies(ties, tie.aId, tie.bId).map(other => other.kind);
    if (kinds.includes('ex-partner') && !kinds.includes('partner')) line.broken = true;
    const family = kinds.some(kind => FAMILY_KINDS.includes(kind));
    if (mode === 'tree') {
      if (hit) lines.push(line);
      else if (!family || treeOf(tie.aId) !== treeOf(tie.bId)) lines.push({ ...line, dashed: true });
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

/**
 * Where the dashes of a broken line go, from its start. One is right in the middle, so a child's line has something
 * to hang from.
 */
export function getBrokenDashes(length: number): { at: number; size: number }[] {
  const [size, gap] = length < 60 ? [4, 3] : [8, 6];
  const half = Math.floor((length / 2 - size / 2) / (size + gap));
  return Array.from({ length: half * 2 + 1 }, (_, i) => ({
    at: length / 2 + (i - half) * (size + gap) - size / 2,
    size,
  }));
}

/** A quarter turn of the family tree: 90 is clockwise (parents on the right), -90 the other way. */
export type MapTurn = -90 | 0 | 90;

/** What the turn button does next: one way, then the other way, then upright again. */
export function getNextTurn(turn: MapTurn): MapTurn {
  if (turn === 0) return 90;
  return turn === 90 ? -90 : 0;
}

/**
 * The family tree with its places and lines turned a quarter. Only where things are turns: people and names are
 * drawn as usual, so they stay upright.
 */
export function turnLayout(layout: MapLayout, turn: MapTurn): MapLayout {
  if (!turn) return layout;
  const { width, height } = layout;
  const at = ({ x, y }: Point): Point => (turn === 90 ? { x: height - y, y: x } : { x: y, y: width - x });
  /** The two corners again, top left first. */
  const span = (x1: number, y1: number, x2: number, y2: number) => {
    const a = at({ x: x1, y: y1 });
    const b = at({ x: x2, y: y2 });
    return { x1: Math.min(a.x, b.x), y1: Math.min(a.y, b.y), x2: Math.max(a.x, b.x), y2: Math.max(a.y, b.y) };
  };
  return {
    ...layout,
    width: height,
    height: width,
    positions: new Map([...layout.positions].map(([id, point]) => [id, at(point)])),
    segments: layout.segments.map(({ x1, y1, x2, y2, broken }) => {
      const turned = span(x1, y1, x2, y2);
      return broken ? { ...turned, broken } : turned;
    }),
    boxes: layout.boxes.map(box => {
      const { x1, y1, x2, y2 } = span(box.x, box.y, box.x + box.width, box.y + box.height);
      return { ...box, x: x1 - BOX_NAME_ROOM, y: y1, width: x2 - x1 + BOX_NAME_ROOM * 2, height: y2 - y1 };
    }),
    folds: layout.folds.map(fold => ({ ...fold, ...at(fold) })),
  };
}

/** Zooms by `factor`, keeping the point of the window at `at` where it is. */
export function zoomAt(
  place: { scale: number; tx: number; ty: number },
  factor: number,
  at: Point,
  limits: { minScale: number; maxScale: number },
): { scale: number; tx: number; ty: number } {
  const scale = Math.min(limits.maxScale, Math.max(limits.minScale, place.scale * factor));
  const ratio = scale / place.scale;
  return { scale, tx: at.x - (at.x - place.tx) * ratio, ty: at.y - (at.y - place.ty) * ratio };
}

/** How far the map's buttons and hint sit from its bottom: at the bottom, or above the timer pills when some show. */
export function getMapControlsBottom(pillsHeight: number): number {
  // The pills float 8 above the bottom
  return pillsHeight > 0 ? pillsHeight + 16 : 10;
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
