import type { PersonTie, TieKind } from '../src/types/person';
import { layoutFamily } from '../src/utils/family-layout';
import { ME_ID } from '../src/utils/people-map-utils';
import { countCrossings, draw, findMistakes } from './fixtures/check-drawing';
import { BIG_FAMILY, HARD_SHAPES, readFamily, type TestFamily, TWO_SIDES } from './fixtures/families';

/** A row's people from left to right. */
const readRow = ({ ids, ties }: TestFamily, row: number) =>
  [...layoutFamily([ME_ID, ...ids], ties, ME_ID)]
    .filter(([, spot]) => spot.row === row)
    .sort((a, b) => a[1].col - b[1].col)
    .map(([id]) => id);

describe('the two sides of your family', () => {
  it('keeps your mom’s brothers on her side and your dad’s on his', () => {
    const row = readRow(TWO_SIDES, 1);
    expect(row.slice(0, 3).sort()).toEqual(['Mom', 'Uncle Hal', 'Uncle Kim']);
    expect(row.slice(2)).toEqual(['Mom', 'Dad', 'Uncle Joe']);
  });

  it('keeps the lines of the two sets of grandparents apart', () => {
    const drawing = draw(TWO_SIDES);
    expect(findMistakes(TWO_SIDES, drawing)).toEqual([]);
    expect(countCrossings(drawing)).toBe(0);
    const y = drawing.positions.get('Mom')?.y as number;
    const bars = drawing.segments
      .filter(line => line.y1 === line.y2 && line.y1 > 0 && line.y1 < y)
      .sort((a, b) => a.x1 - b.x1);
    expect(bars).toHaveLength(2);
    expect(bars[1].x1 - bars[0].x2).toBeGreaterThan(80);
  });
});

describe('a big family', () => {
  it('draws everyone under their own parents, with one crossing', () => {
    const drawing = draw(BIG_FAMILY);
    expect(drawing.positions.size).toBe(BIG_FAMILY.ids.length + 1);
    expect(findMistakes(BIG_FAMILY, drawing)).toEqual([]);
    // Two brothers who married two sisters can't be drawn without one
    expect(countCrossings(drawing)).toBe(1);
  });
});

describe('line thickness', () => {
  it('puts every line on whole pixels, so all come out equally thick', () => {
    const { segments } = draw(BIG_FAMILY);
    expect(segments.flatMap(line => Object.values(line)).filter(value => !Number.isInteger(value))).toEqual([]);
  });
});

describe('hard shapes', () => {
  it.each(Object.entries(HARD_SHAPES))('%s', (_, family) => {
    expect(findMistakes(family, draw(family))).toEqual([]);
  });

  it('hangs only children straight under their parents', () => {
    const { positions, segments } = draw(HARD_SHAPES['four great-grandparent couples']);
    // Seven couples, and one straight line down from each
    expect(positions.size).toBe(15);
    expect(segments).toHaveLength(14);
  });

  it('crosses lines only where the family makes it so', () => {
    const crossed = Object.entries(HARD_SHAPES).filter(([, family]) => countCrossings(draw(family)) > 0);
    expect(crossed.map(([name]) => name)).toEqual([
      'two brothers who married two sisters',
      'every sibling has in-laws',
    ]);
  });

  it('survives ties that make no sense', () => {
    const loop = readFamily(`
      Ann > Bob
      Bob > Ann
      Ann + You > Ann
      Bob = Ann`);
    expect(draw(loop).positions.size).toBe(3);
  });
});

describe('random families', () => {
  /** The same numbers for the same seed. */
  const makeRandom = (seed: number) => {
    let state = seed * 7919 + 13;
    return () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };
  };

  /** Grows a family from you: parents, brothers and sisters, partners, children, now and then two who are related. */
  const grow = (seed: number): TestFamily => {
    const random = makeRandom(seed);
    const pick = <T>(items: T[]) => items[Math.floor(random() * items.length)];
    const rows = new Map([[ME_ID, 0]]);
    const ties: PersonTie[] = [];
    const add = (aId: string, kind: TieKind, bId: string) =>
      ties.push({ id: `t${ties.length}`, aId, bId, kind, feeling: 1, strength: 2, createdAt: 0 });
    const born = (row: number) => {
      const id = `p${rows.size}`;
      rows.set(id, row);
      return id;
    };
    const parentsOf = (id: string) => ties.filter(tie => tie.kind === 'parent' && tie.bId === id).map(tie => tie.aId);
    const partnersOf = (id: string) =>
      ties
        .filter(tie => tie.kind === 'partner' && [tie.aId, tie.bId].includes(id))
        .map(tie => (tie.aId === id ? tie.bId : tie.aId));
    const size = 5 + Math.floor(random() * 50);
    while (rows.size < size) {
      const id = pick([...rows.keys()]);
      const row = rows.get(id) as number;
      const parents = parentsOf(id);
      const partners = partnersOf(id);
      const what = random();
      if (what < 0.3 && !parents.length && row > -3) {
        const mother = born(row - 1);
        add(mother, 'parent', id);
        if (random() < 0.85) {
          const father = born(row - 1);
          add(father, 'parent', id);
          if (random() < 0.8) add(mother, 'partner', father);
        }
      } else if (what < 0.55) {
        if (!parents.length && random() < 0.7) continue;
        const sibling = born(row);
        if (parents.length) for (const parent of parents) add(parent, 'parent', sibling);
        else add(id, 'sibling', sibling);
      } else if (what < 0.75 && row < 2) {
        if (partners.length < (random() < 0.15 ? 3 : 1)) add(id, 'partner', born(row));
      } else if (row < 2) {
        const kid = born(row + 1);
        add(id, 'parent', kid);
        if (partners.length && random() < 0.9) add(pick(partners), 'parent', kid);
      }
      const other = pick([...rows.keys()]);
      if (random() < 0.03 && other !== id && rows.get(other) === row && !partners.includes(other))
        add(id, 'partner', other);
    }
    return { ids: [...rows.keys()].filter(id => id !== ME_ID), ties };
  };

  it('never draws a line that says something else than the ties', () => {
    const wrong: string[] = [];
    for (let seed = 0; seed < 250; seed++) {
      const family = grow(seed);
      const mistakes = findMistakes(family, draw(family));
      if (mistakes.length) wrong.push(`family ${seed}: ${mistakes.slice(0, 3).join('; ')}`);
    }
    expect(wrong).toEqual([]);
  });

  it('draws exes as truly, with every other couple split up', () => {
    const wrong: string[] = [];
    for (let seed = 0; seed < 150; seed++) {
      const { ids, ties } = grow(seed);
      const split = ties.map((tie, i) =>
        tie.kind === 'partner' && i % 2 ? { ...tie, kind: 'ex-partner' as const } : tie,
      );
      const family = { ids, ties: split };
      const mistakes = findMistakes(family, draw(family));
      if (mistakes.length) wrong.push(`family ${seed}: ${mistakes.slice(0, 3).join('; ')}`);
    }
    expect(wrong).toEqual([]);
  });
});
