import type { PersonTie, TieKind } from '../src/types/person';
import {
  buildTie,
  foldName,
  formFromTie,
  getImpliedTies,
  isImpliedOn,
  isSameName,
  matchesName,
  NO_TIE_EDIT,
  planMyTie,
  planTies,
  searchPeople,
  toggleRelation,
} from '../src/utils/add-ties-utils';
import {
  buildTreeLayout,
  describeTieKind,
  getMapGroups,
  ME_ID,
  RELATION_CHOICES,
  withSharedFeeling,
} from '../src/utils/people-map-utils';

const tie = (aId: string, bId: string, kind: TieKind, feeling = 1, feelingBack?: number): PersonTie => ({
  id: `${aId}-${bId}`,
  aId,
  bId,
  kind,
  feeling,
  feelingBack,
  strength: 2,
  createdAt: 0,
});

const parents = [tie('mom', ME_ID, 'parent'), tie('dad', ME_ID, 'parent')];
const nameOf = (id: string) => ({ mom: 'Mom', dad: 'Dad', sofi: 'Sofi' })[id] ?? id;
const form = { feeling: 1, strength: 2, strengthByHand: false };

describe('what they are to you', () => {
  it('reads back the same for every relation, from either end', () => {
    for (const relation of RELATION_CHOICES) {
      const saved = { ...buildTie(ME_ID, 'x', { ...form, relation }, [], 0), id: 't', createdAt: 0 };
      expect(formFromTie(saved, ME_ID).relation).toBe(relation);
    }
  });

  it('puts an aunt above and a nephew below', () => {
    const aunt = buildTie(ME_ID, 'hoa', { ...form, relation: 'aunt-uncle' }, [], 0);
    expect(aunt).toMatchObject({ aId: 'hoa', bId: ME_ID, kind: 'aunt-uncle' });
    const nephew = buildTie(ME_ID, 'bi', { ...form, relation: 'niece-nephew' }, [], 0);
    expect(nephew).toMatchObject({ aId: ME_ID, bId: 'bi', kind: 'aunt-uncle' });
    expect(describeTieKind({ ...nephew, id: 'n', createdAt: 0 }, ME_ID)).toBe('Niece/Nephew');
    expect(describeTieKind({ ...aunt, id: 'a', createdAt: 0 }, ME_ID)).toBe('Aunt/Uncle');
  });

  it('keeps each side its own feeling when the tie is stored the other way round', () => {
    const split = { ...form, relation: 'parent' as const, feeling: 2, feelingBack: -1 };
    const saved = { ...buildTie(ME_ID, 'mom', split, [], 0), id: 't', createdAt: 0 };
    expect(saved).toMatchObject({ aId: 'mom', feeling: -1, feelingBack: 2 });
    expect(formFromTie(saved, ME_ID)).toMatchObject({ feeling: 2, feelingBack: -1 });
  });
});

describe('implied ties', () => {
  const plan = (relation: Parameters<typeof getImpliedTies>[1], ties: PersonTie[], otherIds: string[]) =>
    planTies({
      anchorId: ME_ID,
      otherIds,
      relation,
      choices: {},
      implied: getImpliedTies(ME_ID, relation, ties, nameOf).filter(item => isImpliedOn(item, {}, false)),
      ties,
      contacts: [],
      now: 0,
    }).adds.map(added => `${added.aId} ${added.kind} ${added.bId}`);

  it('makes new siblings the children of your parents', () => {
    expect(getImpliedTies(ME_ID, 'sibling', parents, nameOf)[0].label).toBe("Also Mom's and Dad's child");
    expect(plan('sibling', parents, ['lan'])).toEqual(['me sibling lan', 'mom parent lan', 'dad parent lan']);
  });

  it('asks which side an aunt is from when you have two parents', () => {
    const implied = getImpliedTies(ME_ID, 'aunt-uncle', parents, nameOf);
    expect(implied.map(item => item.label)).toEqual(["Also Mom's sibling", "Also Dad's sibling"]);
    expect(implied.every(item => !item.checked)).toBe(true);
    expect(plan('aunt-uncle', parents, ['hoa'])).toEqual(['hoa aunt-uncle me']);
  });

  it('makes a cousin the child of your only aunt', () => {
    expect(plan('cousin', [tie('hoa', ME_ID, 'aunt-uncle')], ['na'])).toEqual(['me cousin na', 'hoa parent na']);
  });

  it('never gives anyone a third parent', () => {
    const ties = [tie('sofi', ME_ID, 'partner'), tie('a', 'kid', 'parent'), tie('b', 'kid', 'parent')];
    expect(plan('child', ties, ['kid'])).toEqual(['me parent kid']);
  });

  it('adds a new relation beside the one already there, with how you get along', () => {
    const { adds, updates } = planTies({
      anchorId: ME_ID,
      otherIds: ['minh'],
      relation: 'cousin',
      choices: {},
      implied: [],
      ties: [tie(ME_ID, 'minh', 'friend', -2)],
      contacts: [],
      now: 0,
    });
    expect(updates).toEqual([]);
    expect(adds).toMatchObject([{ kind: 'cousin', feeling: -2 }]);
  });

  it('only changes a tie that says the same thing', () => {
    const { adds, updates } = planTies({
      anchorId: ME_ID,
      otherIds: ['minh'],
      relation: 'friend',
      choices: { feeling: 2 },
      implied: [],
      ties: [tie(ME_ID, 'minh', 'cousin'), { ...tie(ME_ID, 'minh', 'friend'), id: 'friends' }],
      contacts: [],
      now: 0,
    });
    expect(adds).toEqual([]);
    expect(updates).toMatchObject([{ id: 'friends', draft: { kind: 'friend', feeling: 2 } }]);
  });
});

describe('a pair with more than one tie', () => {
  it('shares how they get along, from either side', () => {
    const saved = { ...tie('lan', ME_ID, 'aunt-uncle', 2, -1), strength: 3 };
    const ties = withSharedFeeling([tie(ME_ID, 'lan', 'friend'), saved, tie(ME_ID, 'minh', 'friend')], saved);
    expect(ties[0]).toMatchObject({ kind: 'friend', feeling: -1, feelingBack: 2, strength: 3 });
    expect(ties[2]).toMatchObject({ feeling: 1, strength: 2 });
  });

  it('drops a second tie that says the same thing', () => {
    const saved = { ...tie(ME_ID, 'lan', 'friend'), id: 'new' };
    expect(withSharedFeeling([tie('lan', ME_ID, 'friend'), saved], saved)).toEqual([saved]);
  });
});

describe('family tree', () => {
  it('rows grandparents, aunts and cousins by generation', () => {
    const ties = [
      tie('gran', ME_ID, 'grandparent'),
      tie('mom', ME_ID, 'parent'),
      tie('hoa', ME_ID, 'aunt-uncle'),
      tie(ME_ID, 'na', 'cousin'),
      tie(ME_ID, 'bi', 'aunt-uncle'),
    ];
    const ids = ['gran', 'mom', 'hoa', 'na', 'bi'];
    const { positions } = buildTreeLayout(getMapGroups([], ids), ties, new Set());
    const y = (id: string) => positions.get(id)?.y as number;
    expect(y('gran')).toBeLessThan(y('mom'));
    expect(y('hoa')).toBe(y('mom'));
    expect(y('na')).toBe(y(ME_ID));
    expect(y('bi')).toBeGreaterThan(y(ME_ID));
  });
});

describe('finding people', () => {
  const people = [
    { id: '1', name: 'Anh Hiếu', emoji: '' },
    { id: '2', name: 'Đào', emoji: '' },
    { id: '3', name: 'Hiền', emoji: '', nicknames: 'Bo' },
  ];

  it('ignores accents and finds nicknames', () => {
    expect(foldName('Đào')).toBe('dao');
    expect(searchPeople(people, 'hieu', () => false).map(p => p.id)).toEqual(['1']);
    expect(searchPeople(people, 'dao', () => false).map(p => p.id)).toEqual(['2']);
    expect(searchPeople(people, 'bo', () => false).map(p => p.id)).toEqual(['3']);
  });

  it('puts names starting with it, then people not linked yet, first', () => {
    expect(searchPeople(people, 'hi', () => false).map(p => p.id)).toEqual(['3', '1']);
    expect(searchPeople(people, '', id => id === '1').map(p => p.id)).toEqual(['2', '3', '1']);
  });

  it('finds someone by the name they go by on an app', () => {
    expect(matchesName({ name: 'Mom', socials: [{ name: 'Nguyễn Thị Hoa' }] }, 'thi hoa')).toBe(true);
    expect(matchesName({ name: 'Mom' }, 'hoa')).toBe(false);
  });

  it('tells apart names that differ only by accents', () => {
    expect(isSameName('Hà', 'Hạ')).toBe(false);
    expect(isSameName('hà ', 'Hà')).toBe(true);
  });
});

describe('your ties from the person form', () => {
  const save = (edit: Parameters<typeof planMyTie>[1], ties: PersonTie[]) =>
    planMyTie('lan', edit, ties, [], 0, nameOf);
  const none = { adds: [], updates: [], removes: [] };

  it('adds nothing when no relation was picked', () => {
    expect(save(NO_TIE_EDIT, [])).toEqual(none);
  });

  it('leaves a tie alone when it was not touched', () => {
    expect(save(NO_TIE_EDIT, [tie(ME_ID, 'lan', 'friend')])).toEqual(none);
  });

  it('adds the picked relation and what follows from it', () => {
    const { adds } = save({ ...NO_TIE_EDIT, relations: ['sibling'] }, parents);
    expect(adds.map(added => `${added.aId} ${added.kind} ${added.bId}`)).toEqual([
      'me sibling lan',
      'mom parent lan',
      'dad parent lan',
    ]);
  });

  it('keeps the tie already there when another is picked', () => {
    const ties = [tie(ME_ID, 'lan', 'friend', -1)];
    const edit = toggleRelation(NO_TIE_EDIT, ['friend'], 'cousin');
    expect(edit.relations).toEqual(['friend', 'cousin']);
    const plan = save(edit, ties);
    expect(plan.removes).toEqual([]);
    expect(plan.updates).toEqual([]);
    expect(plan.adds).toMatchObject([{ kind: 'cousin', feeling: -1 }]);
  });

  it('removes only what was unpicked, and unpicking a new pick changes nothing', () => {
    const ties = [tie(ME_ID, 'lan', 'friend')];
    expect(save(toggleRelation(NO_TIE_EDIT, ['friend'], 'friend'), ties).removes).toEqual(['me-lan']);
    const back = toggleRelation(toggleRelation(NO_TIE_EDIT, ['friend'], 'cousin'), ['friend'], 'cousin');
    expect(back.relations).toBeUndefined();
  });
});
