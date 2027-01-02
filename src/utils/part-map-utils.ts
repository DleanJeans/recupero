import { BODY_HEIGHT, BODY_SPOTS, BODY_WIDTH, PART_ROLES, SELF_COLOR } from '../data/parts-guide';
import type { Part, PartRole } from '../types/part';

/** Where things sit on the Parts map and the body picture, in px of the view they are drawn in. */

export interface MapPoint {
  x: number;
  y: number;
}
export interface MapRect extends MapPoint {
  width: number;
  height: number;
}
export interface PartNodeSpot extends MapPoint {
  /** x and y are the middle of the circle. */
  size: number;
  labelWidth: number;
}
export interface PartMapLine {
  key: string;
  from: MapPoint;
  to: MapPoint;
  color: string;
  opacity: number;
}
export interface PartsMapLayout {
  landscape: boolean;
  you: MapPoint & { size: number };
  zones: Record<'manager' | 'firefighter' | 'exile', MapRect>;
  nodes: (PartNodeSpot & { part: Part })[];
  /** The "?" circles of a map with nobody on it yet. */
  ghosts: PartNodeSpot[];
  lines: PartMapLine[];
}

const LABEL_HEIGHT = 22;
const NODE_GAP = 6;
const MIN_NODE = 30;
const MAX_LABEL = 132;
/** Title of a zone: two lines in portrait, one in landscape, where height is short. */
const ZONE_HEAD = 46;
const ZONE_HEAD_SHORT = 30;
/** The exile zone's title sits at its left in portrait, with the parts beside it. */
const EXILE_HEAD_WIDTH = 148;
/** A line stops getting brighter after this many sittings. */
const MAX_LINE_SITS = 3;

/** Spreads `count` circles over a rect, as big as they fit. */
export function spreadNodes(count: number, rect: MapRect, maxSize: number): PartNodeSpot[] {
  if (count === 0) return [];
  let best = { columns: 1, size: -1, room: 0 };
  for (let columns = 1; columns <= count; columns++) {
    const cellWidth = rect.width / columns;
    const cellHeight = rect.height / Math.ceil(count / columns);
    const size = Math.min(maxSize, cellWidth - NODE_GAP, cellHeight - LABEL_HEIGHT - NODE_GAP);
    const room = Math.min(cellWidth, MAX_LABEL);
    if (size > best.size || (size === best.size && room > best.room)) best = { columns, size, room };
  }
  const { columns } = best;
  const size = Math.max(MIN_NODE, Math.floor(best.size));
  const rows = Math.ceil(count / columns);
  const cellWidth = rect.width / columns;
  const cellHeight = rect.height / rows;
  // One below the other, they step left and right so the lines from You don't run through them
  const sway = columns === 1 && rows > 1 ? Math.min(rect.width * 0.17, (rect.width - size) / 2) : 0;
  return Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / columns);
    const inRow = row === rows - 1 ? count - row * columns : columns;
    const left = rect.x + (rect.width - inRow * cellWidth) / 2;
    return {
      x: left + ((index % columns) + 0.5) * cellWidth + (row % 2 ? sway : -sway),
      y: rect.y + (row + 0.5) * cellHeight - LABEL_HEIGHT / 2,
      size,
      labelWidth: Math.min(MAX_LABEL, cellWidth - 2 * sway - 4),
    };
  });
}

/** Cuts the title off the top of a zone. */
function belowHead(zone: MapRect, head: number): MapRect {
  return { ...zone, y: zone.y + head, height: zone.height - head };
}

/**
 * The map: You at the top, managers left, firefighters right and exiles at the bottom. Turned on its side in a wide
 * view. Parts whose kind isn't known yet wait beside You.
 */
export function layoutPartsMap(parts: readonly Part[], width: number, height: number): PartsMapLayout {
  const landscape = width > height;
  const w = (share: number) => share * width;
  const h = (share: number) => share * height;
  const tight = height < 360;
  const youSize = tight ? 62 : 78;
  const maxSize = tight ? 52 : 64;
  const head = landscape && tight ? ZONE_HEAD_SHORT : ZONE_HEAD;
  const you = landscape ? { x: w(0.1), y: h(0.5), size: youSize } : { x: w(0.5), y: h(0.11), size: youSize };
  const clear = youSize / 2 + 12;

  const zones = landscape
    ? {
        manager: { x: w(0.22), y: 0, width: w(0.5), height: h(0.49) },
        firefighter: { x: w(0.22), y: h(0.51), width: w(0.5), height: h(0.49) },
        exile: { x: w(0.74), y: 0, width: w(0.26), height },
      }
    : {
        manager: { x: 0, y: h(0.22), width: w(0.49), height: h(0.54) },
        firefighter: { x: w(0.51), y: h(0.22), width: w(0.49), height: h(0.54) },
        exile: { x: 0, y: h(0.775), width, height: h(0.225) },
      };
  const exileRoom = landscape
    ? belowHead(zones.exile, head)
    : { ...zones.exile, x: EXILE_HEAD_WIDTH, width: width - EXILE_HEAD_WIDTH - 6 };
  // Both sides of You
  const beside: MapRect[] = landscape
    ? [
        { x: 0, y: 0, width: w(0.21), height: you.y - clear },
        { x: 0, y: you.y + clear, width: w(0.21), height: height - you.y - clear },
      ]
    : [
        { x: 0, y: 0, width: you.x - clear, height: h(0.22) },
        { x: you.x + clear, y: 0, width: width - you.x - clear, height: h(0.22) },
      ];

  const of = (role: PartRole) => parts.filter(part => part.role === role);
  const place = (members: Part[], rect: MapRect) =>
    spreadNodes(members.length, rect, maxSize).map((spot, index) => ({ ...spot, part: members[index] }));
  const unknown = of('unknown');
  const nodes = [
    ...place(of('manager'), belowHead(zones.manager, head)),
    ...place(of('firefighter'), belowHead(zones.firefighter, head)),
    ...place(of('exile'), exileRoom),
    ...place(
      unknown.filter((_, index) => index % 2 === 0),
      beside[0],
    ),
    ...place(
      unknown.filter((_, index) => index % 2 === 1),
      beside[1],
    ),
  ];

  const spotOf = new Map(nodes.map(node => [node.part.id, node]));
  const lines = nodes.flatMap(node => {
    const { part } = node;
    const guarded = part.guardsId ? spotOf.get(part.guardsId) : undefined;
    const found: PartMapLine[] = [];
    if (part.role !== 'exile') {
      const opacity = 0.16 + Math.min(MAX_LINE_SITS, part.sits) * 0.2;
      found.push({ key: part.id, from: you, to: node, color: SELF_COLOR, opacity });
    }
    if (guarded) {
      found.push({ key: `${part.id}-guards`, from: node, to: guarded, color: PART_ROLES.exile.color, opacity: 0.55 });
    }
    return found;
  });

  const ghosts = parts.length
    ? []
    : [
        ...spreadNodes(1, belowHead(zones.manager, head), maxSize),
        ...spreadNodes(1, belowHead(zones.firefighter, head), maxSize),
        ...spreadNodes(1, exileRoom, maxSize),
      ];
  return { landscape, you, zones, nodes, ghosts, lines };
}

export interface BodyTag {
  part: Part;
  side: 'left' | 'right';
  /** The dot on the body. */
  pin: MapPoint;
  /** Middle height of the name beside it, and where its line ends. */
  tag: MapPoint;
}
export interface BodyLayout {
  /** The body picture's size; it stands in the middle. */
  figure: { left: number; width: number; height: number };
  /** Distance from the side of the view to a name's outer edge. */
  inset: number;
  tagWidth: number;
  tags: BodyTag[];
}

const TAG_GAP = 54;
const TAG_HALF = 24;
const TAG_REACH = 190;
/** Spots on the left of the body get their name at the left first. */
const LEFT_SPOTS = new Set(['shoulders', 'hands', 'chest']);

/** The Body view: a dot where each part is felt, and its name beside the body without names on top of each other. */
export function layoutBody(parts: readonly Part[], width: number, height: number): BodyLayout {
  const scale = height / BODY_HEIGHT;
  const left = width / 2 - (BODY_WIDTH / 2) * scale;
  const reach = Math.min(width / 2 - 4, TAG_REACH);
  const used: Record<string, number> = {};
  const sides: Record<'left' | 'right', BodyTag[]> = { left: [], right: [] };

  for (const part of parts) {
    const spot = BODY_SPOTS.find(one => one.id === part.body);
    if (!spot) continue;
    const before = used[spot.id] ?? 0;
    used[spot.id] = before + 1;
    const first = LEFT_SPOTS.has(spot.id) ? 'left' : 'right';
    const side = before % 2 === 0 ? first : first === 'left' ? 'right' : 'left';
    // A second one at the same spot sits a little beside the first
    const shift = before === 0 ? 0 : Math.ceil(before / 2) * 10 * (before % 2 ? 1 : -1);
    const pin = { x: left + (spot.x + shift) * scale, y: spot.y * scale };
    const tagX = side === 'left' ? width / 2 - reach + 70 : width / 2 + reach - 70;
    // Names of the hands go below them, clear of the arm
    sides[side].push({
      part,
      side,
      pin,
      tag: { x: tagX, y: pin.y + (spot.id === 'hands' ? 52 * Math.min(1, scale) : 0) },
    });
  }

  for (const tags of Object.values(sides)) {
    tags.sort((a, b) => a.tag.y - b.tag.y);
    const gap = Math.min(TAG_GAP, (height - TAG_HALF * 2) / Math.max(1, tags.length - 1));
    tags.forEach((one, index) => {
      // Down from the one above, but leaving room for the ones below
      const lowest = height - TAG_HALF - (tags.length - 1 - index) * gap;
      const above = index > 0 ? tags[index - 1].tag.y + gap : TAG_HALF;
      one.tag.y = Math.min(Math.max(one.tag.y, above), lowest);
    });
  }
  return {
    figure: { left, width: BODY_WIDTH * scale, height },
    inset: width / 2 - reach,
    tagWidth: reach - 22,
    tags: [...sides.left, ...sides.right],
  };
}
