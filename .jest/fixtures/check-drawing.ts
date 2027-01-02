import type { PersonTie } from '../../src/types/person';
import { drawFamily, type FamilyDrawing, type TreeMetrics, withSharedParents } from '../../src/utils/family-layout';
import { ME_ID } from '../../src/utils/people-map-utils';
import type { TestFamily } from './families';

export const METRICS: TreeMetrics = {
  col: 92,
  row: 120,
  name: 37,
  rootName: 42,
  barTop: 46,
  barBottom: 30,
  barStep: 14,
};

export const draw = ({ ids, ties }: TestFamily): FamilyDrawing => drawFamily([ME_ID, ...ids], ties, METRICS, ME_ID);

const near = (a: number, b: number, by = 0.6) => Math.abs(a - b) < by;

/** What a reader could get wrong about the drawing, in words. Empty when it says exactly what the ties say. */
export function findMistakes(
  { ids, ties }: TestFamily,
  drawing: FamilyDrawing,
  nameless: ReadonlySet<string> = new Set(),
): string[] {
  const { positions, segments } = drawing;
  const mistakes: string[] = [];
  const everyone = [ME_ID, ...ids];
  const at = (id: string) => positions.get(id) as { x: number; y: number };
  for (const a of everyone) {
    for (const b of everyone) {
      if (a < b && near(at(a).y, at(b).y) && Math.abs(at(a).x - at(b).x) < 91) mistakes.push(`${a} is on top of ${b}`);
    }
  }
  for (const [i, a] of segments.entries()) {
    for (const b of segments.slice(i + 1)) {
      const level = near(a.y1, a.y2) && near(b.y1, b.y2) && near(a.y1, b.y1, 6);
      const upright = near(a.x1, a.x2) && near(b.x1, b.x2) && near(a.x1, b.x1, 3);
      if (level && Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1) > 1)
        mistakes.push(`level lines run together at ${a.y1}`);
      if (upright && Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1) > 1)
        mistakes.push(`upright lines run together at ${a.x1}`);
    }
  }
  // Nobody has a line through them or their name
  for (const id of everyone) {
    const { x, y } = at(id);
    for (const s of segments) {
      if (near(s.x1, s.x2) && near(s.x1, x, 12) && s.y1 < y - 1 && s.y2 > y + 1)
        mistakes.push(`a line goes through ${id}`);
      if (!nameless.has(id) && near(s.x1, s.x2) && near(s.x1, x, 12) && s.y1 < y + 34 && s.y2 > y + 20)
        mistakes.push(`a line crosses ${id}'s name`);
      if (near(s.y1, s.y2) && near(s.y1, y) && s.x1 < x - 1 && s.x2 > x + 1)
        mistakes.push(`a couple's line goes through ${id}`);
    }
  }
  // Follow the lines from each child up: they must reach their own parents and nobody else
  const parentsOf = new Map<string, string[]>();
  for (const tie of withSharedParents(ties)) {
    if (tie.kind === 'parent') parentsOf.set(tie.bId, [...(parentsOf.get(tie.bId) ?? []), tie.aId]);
  }
  for (const id of everyone) {
    const parents = parentsOf.get(id) ?? [];
    for (const parent of parents) if (at(parent).y >= at(id).y - 1) mistakes.push(`${parent} is not above ${id}`);
    const found = followUp(id, drawing, everyone);
    const missing = parents.filter(parent => !found.has(parent) && !isPartner(ties, parent, [...found]));
    const extra = [...found].filter(other => !parents.includes(other) && !isPartner(ties, other, parents));
    if (missing.length) mistakes.push(`${id}'s lines miss ${missing.join(', ')}`);
    if (extra.length) mistakes.push(`${id}'s lines lead to ${extra.join(', ')}`);
  }
  return [...new Set(mistakes)];
}

/** Someone's third partner, or a third parent, is joined to a parent the lines do reach. */
function isPartner(ties: PersonTie[], id: string, parents: string[]) {
  return ties.some(
    tie =>
      (tie.kind === 'partner' || tie.kind === 'ex-partner') &&
      [tie.aId, tie.bId].includes(id) &&
      parents.some(parent => [tie.aId, tie.bId].includes(parent)),
  );
}

/** The people reached by following joined lines from someone's head, over the gaps where lines cross. */
function followUp(id: string, { positions, segments }: FamilyDrawing, everyone: string[]): Set<string> {
  const start = positions.get(id) as { x: number; y: number };
  const found = new Set<string>();
  const touches = (px: number, py: number, s: (typeof segments)[number]) =>
    px > s.x1 - 0.6 && px < s.x2 + 0.6 && py > s.y1 - 0.6 && py < s.y2 + 0.6;
  const seen = new Set<number>();
  const queue = segments.flatMap((s, i) =>
    near(s.x1, s.x2) && near(s.x1, start.x, 3) && near(s.y2, start.y) ? [i] : [],
  );
  for (const i of queue) {
    if (seen.has(i)) continue;
    seen.add(i);
    const s = segments[i];
    const isLevel = near(s.y1, s.y2);
    for (const other of everyone) {
      if (other === id) continue;
      const { x, y } = positions.get(other) as { x: number; y: number };
      if (y >= start.y - 1) continue;
      const couple = isLevel && near(y, s.y1) && (near(x, s.x1, 1.5) || near(x, s.x2, 1.5));
      const under = !isLevel && near(x, s.x1, 6) && s.y1 > y - 1 && s.y1 < y + 48;
      if (couple || under) found.add(other);
    }
    segments.forEach((t, j) => {
      if (seen.has(j) || t.y2 > start.y + 1 || i === j) return;
      // Stay within the lines above: never down to a brother's own family
      const joined =
        touches(t.x1, t.y1, s) || touches(t.x2, t.y2, s) || touches(s.x1, s.y1, t) || touches(s.x2, s.y2, t);
      const overGap = near(s.x1, s.x2) && near(t.x1, t.x2) && near(s.x1, t.x1) && near(s.y1 - t.y2, 8);
      if ((joined && !meetAtPerson(s, t)) || overGap) queue.push(j);
    });
  }
  return found;

  /** Two lines that end at the same person aren't one line. */
  function meetAtPerson(s: (typeof segments)[number], t: (typeof segments)[number]) {
    return everyone.some(other => {
      const { x, y } = positions.get(other) as { x: number; y: number };
      return touches(x, y, s) && touches(x, y, t);
    });
  }
}

/** Places where two lines cross. */
export function countCrossings({ segments }: FamilyDrawing): number {
  let count = 0;
  for (const s of segments) {
    if (!near(s.x1, s.x2)) continue;
    if (segments.some(t => near(t.x1, t.x2) && near(t.x1, s.x1) && near(t.y1 - s.y2, 8))) count++;
  }
  return count;
}
