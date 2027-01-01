import type { Person, PersonTie, TieKind } from '../src/types/person';
import {
  getImpliedTies,
  getNewNameKind,
  isImpliedOn,
  matchesName,
  NO_TIE_EDIT,
  pickOnEnter,
  planMyTie,
  planTies,
  toggleRelation,
} from '../src/utils/add-ties-utils';
import { assignSocialName } from '../src/utils/detected-name-utils';
import { layoutFamily, withSharedParents } from '../src/utils/family-layout';
import { buildJournalRefs, getJournalPickerItems } from '../src/utils/journal-ref-utils';
import { resolveLinkTarget } from '../src/utils/metadata-link-utils';
import {
  buildTreeLayout,
  describeTieKind,
  getBrokenDashes,
  getMapGroups,
  getMapLines,
  getMyLink,
  ME_ID,
} from '../src/utils/people-map-utils';
import { matchPersonBySender } from '../src/utils/people-utils';
import { buildPersonLabels, getMapLabelSize, getPersonLabels } from '../src/utils/person-label-utils';
import { draw } from './fixtures/check-drawing';
import { HARD_SHAPES, readFamily } from './fixtures/families';

// Nobody here is real
const person = (id: string, name: string, more: Partial<Person> = {}): Person => ({
  id,
  name,
  emoji: '🧑',
  nicknames: '',
  phone: '',
  birthday: '',
  address: '',
  preferences: '',
  nudgeDays: 30,
  createdAt: 0,
  ...more,
});
const tie = (aId: string, kind: TieKind, bId: string): PersonTie => ({
  id: `${aId}-${kind}-${bId}`,
  aId,
  bId,
  kind,
  feeling: 1,
  strength: 2,
  createdAt: 0,
});
const people = [
  person('h1', 'Hà'),
  person('h2', 'hà '),
  person('ha', 'Hạ'),
  person('tuan', 'Tuấn'),
  person('ben', 'Ben'),
];
const couples = [tie('h1', 'partner', 'tuan'), tie('ben', 'partner', 'h2'), tie('ha', 'partner', 'ben')];

describe('two people with the same name', () => {
  it('shows the partner after the name, only for them', () => {
    expect([...buildPersonLabels(people, couples)]).toEqual([
      ['h1', 'Hà (Tuấn)'],
      ['h2', 'hà  (Ben)'],
    ]);
  });

  it('leaves the saved name alone', () => {
    buildPersonLabels(people, couples);
    expect(people[0].name).toBe('Hà');
  });

  it('says so when you are the partner, and nothing about an ex or no partner', () => {
    const ties = [tie(ME_ID, 'partner', 'h1'), tie('h2', 'ex-partner', 'tuan')];
    expect([...buildPersonLabels(people, ties)]).toEqual([['h1', 'Hà (your partner)']]);
  });

  it('is worked out again only when people or ties change', () => {
    const labels = getPersonLabels(people, couples);
    expect(getPersonLabels(people, couples)).toBe(labels);
    expect(getPersonLabels(people, [])).not.toBe(labels);
  });

  it('makes a long one smaller on the map', () => {
    expect(getMapLabelSize('Hà (Tuấn)')).toBe(12);
    expect(getMapLabelSize('Phương (Nguyên Anh)')).toBeLessThan(12);
  });

  it('is found by both names, but not by the partner alone', () => {
    const ha = { name: 'Hà', label: 'Hà (Tuấn)' };
    for (const query of ['ha', 'hà tu', 'Hà (Tuấn)', 'ha (t']) expect(matchesName(ha, query)).toBe(true);
    for (const query of ['tuan', 'ha ben']) expect(matchesName(ha, query)).toBe(false);
  });

  it('offers a name someone has as another one, and never takes it on Enter', () => {
    const names = people.map(one => one.name);
    expect(getNewNameKind('hà', names)).toBe('another');
    expect(getNewNameKind('Ha', names)).toBe('new');
    expect(getNewNameKind(' ', names)).toBeUndefined();
    expect(getNewNameKind('you', names)).toBeUndefined();
    expect(pickOnEnter(people, 'Hà')?.id).toBe('h1');
    expect(pickOnEnter(people, 'Hà', id => id === 'h1')?.id).toBe('h2');
    expect(pickOnEnter(people, 'Hạ')?.id).toBe('ha');
  });

  it('keeps a chat with the one it was assigned to', () => {
    const [changed] = assignSocialName(people, 'ha', 'Hạ', ['zalo']);
    expect(changed).toBeUndefined();
    const two = [person('h1', 'Hà'), person('h2', 'Hà')];
    expect(matchPersonBySender('Hà', two)?.id).toBe('h1');
    const [second] = assignSocialName(two, 'h2', 'Hà', ['messenger']);
    expect(matchPersonBySender('hà', [two[0], second])?.id).toBe('h2');
  });

  it('tells them apart in a picker, but writes the plain name in the journal', () => {
    const targets = { tasks: [], behaviors: [], people, labels: buildPersonLabels(people, couples) };
    const options = { today: '2027-01-01', hidePrivate: false };
    expect(resolveLinkTarget('person', 'h1', targets)?.label).toBe('Hà (Tuấn)');
    const [item] = getJournalPickerItems('ha tu', targets, options);
    expect(item).toMatchObject({ id: 'h1', label: 'Hà', shown: 'Hà (Tuấn)' });
    const refs = buildJournalRefs('Met [Hà](recupero://person/h1)', targets, options);
    for (const ref of Object.values(refs)) expect(ref.label).toBe('Hà');
  });
});

describe('ex-partners', () => {
  const family = HARD_SHAPES['divorced, both with someone new'];

  it('stand side by side with a broken line, and a whole one to who came after', () => {
    const { positions, segments } = draw(family);
    const at = (id: string) => positions.get(id) as { x: number; y: number };
    const between = (a: string, b: string) =>
      segments.find(
        line => line.y1 === at(a).y && line.y2 === at(a).y && [at(a).x, at(b).x].sort((x, y) => x - y)[0] === line.x1,
      );
    expect(between('Mom', 'Dad')?.broken).toBe(true);
    expect(between('Mom', 'Stan')?.broken).toBeUndefined();
    expect(between('Dad', 'Bea')?.broken).toBeUndefined();
    expect(segments.filter(line => line.broken)).toHaveLength(2);
  });

  it('keep the broken line on the map and in colour when one is tapped', () => {
    const groups = getMapGroups([], family.ids);
    const layout = buildTreeLayout(groups, family.ties, new Set());
    expect(layout.segments.filter(line => line.broken)).toHaveLength(2);
    const lines = getMapLines({
      mode: 'tree',
      filter: 'group',
      focusId: 'Mom',
      positions: layout.positions,
      ties: family.ties,
      mapGroups: groups,
      myLink: id => getMyLink(id, family.ties, [], 0),
    });
    expect(lines.filter(line => line.broken).map(line => line.toId)).toEqual(['Dad']);
    expect(lines.some(line => line.dashed)).toBe(false);
  });

  it('have a dash in the middle, where the children hang from', () => {
    for (const length of [42, 60, 92, 131]) {
      const dashes = getBrokenDashes(length);
      expect(dashes.some(({ at, size }) => at < length / 2 && at + size > length / 2)).toBe(true);
      expect(dashes[0].at).toBeGreaterThanOrEqual(0);
      const end = dashes[dashes.length - 1];
      expect(end.at + end.size).toBeLessThanOrEqual(length);
    }
  });

  it('take the place of Partner, keeping how they get along', () => {
    const before = { ...tie('mom', 'partner', 'dad'), feeling: -1 };
    const plan = (relation: 'ex-partner' | 'partner', ties: PersonTie[]) =>
      planTies({ anchorId: 'mom', otherIds: ['dad'], relation, choices: {}, implied: [], ties, contacts: [], now: 0 });
    const { adds, updates } = plan('ex-partner', [before]);
    expect(adds).toEqual([]);
    expect(updates).toMatchObject([{ id: before.id, draft: { kind: 'ex-partner', feeling: -1 } }]);
    expect(plan('partner', [{ ...before, kind: 'ex-partner' }]).updates).toMatchObject([
      { draft: { kind: 'partner' } },
    ]);
    expect(describeTieKind({ ...before, kind: 'ex-partner' }, 'dad')).toBe('Ex-partner');
  });

  it('can be picked on someone’s own form, in one tap', () => {
    const ties = [{ ...tie(ME_ID, 'partner', 'sofi'), feeling: -2 }, tie(ME_ID, 'friend', 'sofi')];
    const edit = toggleRelation(NO_TIE_EDIT, ['partner', 'friend'], 'ex-partner');
    expect(edit.relations).toEqual(['friend', 'ex-partner']);
    const plan = planMyTie('sofi', { ...edit, choices: { feeling: 0 } }, ties, [], 0, id => id);
    expect(plan.removes).toEqual([]);
    expect(plan.adds).toEqual([]);
    expect(plan.updates.find(update => update.id === ties[0].id)?.draft).toMatchObject({
      kind: 'ex-partner',
      feeling: 0,
    });
    expect(plan.updates.filter(update => update.id === ties[0].id)).toHaveLength(1);
  });

  it('leave it to you whose child a new one is', () => {
    const nameOf = (id: string) => id;
    const both = [tie('dad', 'partner', 'bea'), tie('dad', 'ex-partner', 'mom')];
    const child = getImpliedTies('dad', 'child', both, nameOf);
    expect(child.map(item => [item.label, item.checked])).toEqual([
      ["Also bea's child", false],
      ["Also mom's child", false],
    ]);
    const parents = [tie('mom', 'parent', ME_ID), tie('dad', 'parent', ME_ID)];
    expect(getImpliedTies(ME_ID, 'sibling', parents, nameOf)).toHaveLength(1);
    const apart = getImpliedTies(ME_ID, 'sibling', [...parents, tie('dad', 'ex-partner', 'mom')], nameOf);
    expect(apart.map(item => [item.label, item.checked])).toEqual([
      ["Also mom's child", true],
      ["Also dad's child", true],
    ]);
  });
});

describe('step siblings', () => {
  const nameOf = (id: string) => id;
  const home = [
    tie('mom', 'parent', ME_ID),
    tie('dad', 'parent', ME_ID),
    tie('mom', 'ex-partner', 'dad'),
    tie('mom', 'partner', 'stan'),
  ];

  it('become the stepparent’s child, never your parents’', () => {
    const implied = getImpliedTies(ME_ID, 'step-sibling', home, nameOf);
    expect(implied.map(item => [item.label, item.checked])).toEqual([["Also stan's child", true]]);
    const { adds } = planTies({
      anchorId: ME_ID,
      otherIds: ['lou'],
      relation: 'step-sibling',
      choices: {},
      implied: implied.filter(item => isImpliedOn(item, {}, false)),
      ties: home,
      contacts: [],
      now: 0,
    });
    expect(adds.map(({ aId, kind, bId }) => `${aId} ${kind} ${bId}`)).toEqual([
      'me step-sibling lou',
      'stan parent lou',
    ]);
    expect(describeTieKind({ ...adds[0], id: 't', createdAt: 0 }, 'lou')).toBe('Step sibling');
  });

  it('sit on your row without taking your parents or a line', () => {
    const ties = [...home, tie(ME_ID, 'step-sibling', 'lou')];
    const rows = layoutFamily([ME_ID, 'mom', 'dad', 'stan', 'lou'], ties, ME_ID);
    expect(rows.get('lou')?.row).toBe(rows.get(ME_ID)?.row);
    expect(withSharedParents(ties).filter(one => one.kind === 'parent' && one.bId === 'lou')).toEqual([]);
  });

  it('don’t get your other parent', () => {
    const ties = [tie('stan', 'parent', 'kit'), tie('mom', 'parent', 'kit'), tie('mom', 'parent', ME_ID)];
    expect(getImpliedTies(ME_ID, 'parent', ties, nameOf)).toEqual([]);
  });
});

it('reads the test families’ short forms', () => {
  expect(readFamily('Ann / Bob > You\nYou ~ Kit').ties.map(one => one.kind)).toEqual([
    'ex-partner',
    'parent',
    'parent',
    'step-sibling',
  ]);
});
