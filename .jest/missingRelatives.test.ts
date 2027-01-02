import type { PersonGroup, PersonTie } from '../src/types/person';
import { planFilling } from '../src/utils/add-ties-utils';
import { drawFamily } from '../src/utils/family-layout';
import { describeMissing, findMissingRelatives } from '../src/utils/missing-relatives';
import {
  buildTreeLayout,
  findMissingSpot,
  getMapGroups,
  getPointsOf,
  ME_ID,
  turnLayout,
} from '../src/utils/people-map-utils';
import { countCrossings, findMistakes, METRICS } from './fixtures/check-drawing';
import { BIG_FAMILY, readFamily, type TestFamily } from './fixtures/families';

/** The request's shape: your mom's mom has a sister and a niece, and the niece is also your aunt. */
const NIECE_FAR_AWAY = readFamily(`
  Mom + Dad > You, Ben
  Opa + Gran > Uncle Kim, Mom, Uncle Ned
  Gran = Gran Sis
  Uncle Kim > Ann
  Pop + Nana > Dad, Aunt Flo
  Hana ^ You
  Gran ^ Hana
  Hana > Vic
`);

const everyone = ({ ids }: TestFamily) => [ME_ID, ...ids];
const find = (family: TestFamily) => findMissingRelatives(everyone(family), family.ties);
/** The family with its missing relatives in it, and who they are a parent of: "missing > Hana". */
const complete = (family: TestFamily) => {
  const { people, ties } = find(family);
  return { ids: [...family.ids, ...people.map(person => person.id)], ties: [...family.ties, ...ties] };
};
const parentsOf = (ties: PersonTie[], id: string) =>
  ties.filter(tie => tie.kind === 'parent' && tie.bId === id).map(tie => tie.aId);
const draw = (family: TestFamily) => {
  const whole = complete(family);
  const nameless = new Set(whole.ids.filter(id => !family.ids.includes(id)));
  const drawing = drawFamily([ME_ID, ...whole.ids], whole.ties, METRICS, ME_ID, nameless);
  return { drawing, mistakes: findMistakes(whole, drawing, nameless) };
};

describe('a niece whose parents were never added', () => {
  it('adds her parent, and the two parents that one shares with her aunt', () => {
    const { people, ties } = find(NIECE_FAR_AWAY);
    expect(people.map(person => person.childIds)).toEqual([['Hana'], ['Gran'], ['Gran']]);
    const [mother, ...grandparents] = people.map(person => person.id);
    expect(parentsOf(ties, 'Hana')).toEqual([mother]);
    expect(parentsOf(ties, mother)).toEqual(grandparents);
    expect(parentsOf(ties, 'Gran')).toEqual(grandparents);
  });

  it('draws her in her aunt’s branch, a row under her, with the lines right', () => {
    const { drawing, mistakes } = draw(NIECE_FAR_AWAY);
    expect(mistakes).toEqual([]);
    expect(countCrossings(drawing)).toBe(0);
    const at = (id: string) => drawing.positions.get(id) as { x: number; y: number };
    expect(at('Hana').y).toBe(at('Mom').y);
    const [mother, first, second] = find(NIECE_FAR_AWAY).people.map(person => at(person.id));
    expect(mother.y).toBe(at('Gran').y);
    expect([first.y, second.y]).toEqual([0, 0]);
    // Her mother stands with her mother's sisters, nobody else between them
    const row = [...drawing.positions].filter(([, point]) => point.y === mother.y).sort((a, b) => a[1].x - b[1].x);
    const sisters = row.map(([id], i) => (['Gran', 'Gran Sis'].includes(id) || id.startsWith('missing') ? i : -1));
    const spots = sisters.filter(i => i >= 0);
    expect(spots[2] - spots[0]).toBe(2);
  });

  it('is gone once the real people are there', () => {
    const known = readFamily(`
      Opa + Gran > Mom
      Mom > You
      Great Abe + Great Bea > Gran, Ida
      Gran ^ Hana
      Ida > Hana`);
    expect(find(known)).toEqual({ people: [], ties: [] });
  });
});

describe('what the ties leave open', () => {
  const childrenOfMissing = (text: string) => find(readFamily(text)).people.map(person => person.childIds.join());

  it('leaves aunts alone whose line is already there, by blood or by marriage', () => {
    expect(find(BIG_FAMILY).people).toEqual([]);
    expect(childrenOfMissing('Mom > You\nMom = Una\nUna + Al\nUna ^ You\nAl ^ You')).toEqual([]);
  });

  it('doesn’t guess which side an aunt is on when both parents are there', () => {
    expect(childrenOfMissing('Mom + Dad > You\nUna ^ You')).toEqual([]);
  });

  it('takes the one parent who is there as the aunt’s brother or sister', () => {
    expect(childrenOfMissing('Mom > You\nUna ^ You')).toEqual(['Una', 'Una']);
    const known = complete(readFamily('Opa + Oma > Una\nMom > You\nUna ^ You'));
    expect(parentsOf(known.ties, 'Mom')).toEqual(['Opa', 'Oma']);
  });

  it('adds the other parent when the one who is there can’t be', () => {
    const inLaw = readFamily('Dad > You\nUna ^ You');
    inLaw.ties.push({ ...inLaw.ties[0], id: 'in-law', aId: 'Dad', bId: 'Una', kind: 'in-law' });
    expect(find(inLaw).people.map(person => person.childIds.join())).toEqual([ME_ID, 'Una', 'Una']);
    expect(childrenOfMissing('Opa + Oma > Una\nPop + Nana > Dad\nDad > You, Ben\nUna ^ You')).toEqual([`${ME_ID},Ben`]);
  });

  it('adds the second grandparent beside the one who is there', () => {
    expect(childrenOfMissing('Oma > Una, Joe\nUna ^ You')).toEqual([ME_ID, 'Una,Joe']);
  });

  it('gives nieces a parent each, unless they are brother and sister', () => {
    expect(childrenOfMissing('Una ^ You\nUna ^ Kit')).toEqual([ME_ID, 'Una', 'Una', 'Kit']);
    expect(childrenOfMissing('Una ^ You\nUna ^ Kit\nYou = Kit')).toEqual([ME_ID, 'Una', 'Una']);
  });

  it('draws every one of these without a wrong line', () => {
    const shapes = [
      'Mom > You\nUna ^ You',
      'Una ^ You\nUna ^ Kit\nUna ^ Lou',
      'Una ^ You\nVic ^ You\nUna + Al > Kit',
      'Opa + Oma > Una\nPop + Nana > Vic\nUna ^ You\nVic ^ You',
      'Oma > Una, Joe\nUna ^ You\nJoe + Bea > Kit',
      'Una ^ You\nYou ^ Una',
      'Una ^ You\nYou > Kit\nKit ^ Una',
    ];
    for (const shape of shapes) {
      expect([shape, draw(readFamily(shape)).mistakes]).toEqual([shape, []]);
    }
  });
});

describe('a big family with people left out', () => {
  /** Who is whose aunt or uncle by blood. */
  const aunts = BIG_FAMILY.ties.flatMap(({ kind, aId, bId }) => {
    if (kind !== 'parent') return [];
    const siblings = parentsOf(BIG_FAMILY.ties, aId).flatMap(grandparent =>
      BIG_FAMILY.ties.filter(tie => tie.kind === 'parent' && tie.aId === grandparent && tie.bId !== aId),
    );
    return [...new Set(siblings.map(tie => tie.bId))].map(aunt => [aunt, bId]);
  });

  it('never draws a line that says something else than the ties', () => {
    const wrong: string[] = [];
    let drawn = 0;
    for (let seed = 1; seed <= 120; seed++) {
      let state = seed * 7919;
      const random = () => {
        state = (state * 1664525 + 1013904223) >>> 0;
        return state / 4294967296;
      };
      const ids = BIG_FAMILY.ids.filter(() => random() < 0.6);
      const there = new Set(everyone({ ids, ties: [] }));
      const [first] = BIG_FAMILY.ties;
      const all = [
        ...BIG_FAMILY.ties,
        ...aunts.map(([aId, bId], i) => ({ ...first, id: `a${i}`, aId, bId, kind: 'aunt-uncle' as const })),
      ];
      const family = { ids, ties: all.filter(tie => there.has(tie.aId) && there.has(tie.bId)) };
      drawn += find(family).people.length;
      const { mistakes } = draw(family);
      if (mistakes.length) wrong.push(`family ${seed}: ${mistakes.slice(0, 3).join('; ')}`);
    }
    expect(wrong).toEqual([]);
    expect(drawn).toBeGreaterThan(100);
  });
});

describe('the map', () => {
  const groups = getMapGroups([], NIECE_FAR_AWAY.ids);

  it('has a place for them upright and turned, next to who they belong to', () => {
    const layout = buildTreeLayout(groups, NIECE_FAR_AWAY.ties, new Set());
    expect(layout.missing).toHaveLength(3);
    for (const turn of [0, 90, -90] as const) {
      const { positions, missing } = turnLayout(layout, turn);
      expect(missing.every(person => positions.has(person.id))).toBe(true);
    }
    expect(getPointsOf(layout, ['Hana'])).toHaveLength(2);
  });

  it('counts only real people in "+N", and hides who is above nobody', () => {
    const family = readFamily('Opa + Oma > Una, Mom\nMom > You\nUna ^ Hana\nHana > Vic');
    const open = buildTreeLayout(getMapGroups([], family.ids), family.ties, new Set());
    expect(open.missing).toHaveLength(1);
    const folded = buildTreeLayout(getMapGroups([], family.ids), family.ties, new Set(['Opa']));
    expect(folded.missing).toEqual([]);
    expect(folded.folds.map(fold => fold.count)).toEqual([5]);
  });

  it('adds them to another family’s own tree too', () => {
    const group: PersonGroup = {
      id: 'g',
      name: 'The Smiths',
      emoji: '🏠',
      kind: 'family',
      memberIds: ['Una', 'Kit'],
      createdAt: 1,
    };
    const { ties } = readFamily('Una ^ Kit');
    const mapGroups = getMapGroups([group], ['Una', 'Kit']);
    const { missing } = buildTreeLayout(mapGroups, ties, new Set());
    expect(missing).toHaveLength(3);
    expect(findMissingSpot(missing[0].id, mapGroups, ties)?.groupId).toBe('g');
  });

  it('names them after their child', () => {
    const [mother] = find(NIECE_FAR_AWAY).people;
    expect(describeMissing(mother, id => id)).toBe('Hana’s parent');
    expect(describeMissing({ id: 'x', childIds: [ME_ID] }, () => undefined)).toBe('your parent');
  });
});

describe('adding someone in a dashed person’s place', () => {
  /** Taps the dashed person at `index` and saves `name` there. */
  const fill = (family: TestFamily, index: number, name: string): TestFamily => {
    const { people } = find(family);
    const spot = findMissingSpot(people[index].id, getMapGroups([], family.ids), family.ties);
    if (!spot) throw new Error('nobody is missing there');
    const { adds } = planFilling(spot, name, family.ties, [], 0);
    const ties = adds.map((draft, i) => ({ ...draft, id: `${name}${i}`, createdAt: 1 }));
    return { ids: [...family.ids, name], ties: [...family.ties, ...ties] };
  };
  const orders = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0],
  ];

  it.each(orders)('keeps the others dashed until all three are there (%i %i %i)', (...order) => {
    const roles = ['Ida', 'Great Abe', 'Great Bea'];
    let family = NIECE_FAR_AWAY;
    const left = [0, 1, 2];
    for (const role of order) {
      // The mother comes first when she is still missing, then the grandparents
      const isMother = role === 0;
      const index = isMother ? 0 : left.includes(0) ? 1 : 0;
      family = fill(family, index, roles[role]);
      left.splice(left.indexOf(role), 1);
      expect(find(family).people).toHaveLength(left.length);
      expect(draw(family).mistakes).toEqual([]);
    }
    expect(parentsOf(family.ties, 'Hana')).toEqual(['Ida']);
    for (const id of ['Gran', 'Ida']) expect(parentsOf(family.ties, id).sort()).toEqual(['Great Abe', 'Great Bea']);
    expect(new Set(family.ties.map(tie => `${tie.aId} ${tie.kind} ${tie.bId}`)).size).toBe(family.ties.length);
  });

  it('is an ordinary new person when nobody is missing there any more', () => {
    expect(findMissingSpot('missing:t1:parent', getMapGroups([], ['Una']), [])).toBeUndefined();
  });
});
