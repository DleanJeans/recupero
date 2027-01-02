import type { PersonTie, TieKind } from '../src/types/person';
import { ME_ID } from '../src/utils/people-map-utils';
import { deduceTies, getDeducedTies } from '../src/utils/tie-deduction-utils';

const tie = (aId: string, bId: string, kind: TieKind): PersonTie => ({
  id: `${aId}-${bId}-${kind}`,
  aId,
  bId,
  kind,
  feeling: 1,
  strength: 2,
  createdAt: 0,
});
const parentsOf = (child: string, ...parents: string[]) => parents.map(parent => tie(parent, child, 'parent'));
/** What `other` is to `viewer`, worked out. */
const what = (ties: PersonTie[], viewer: string, other: string) => deduceTies(ties).get(viewer)?.get(other);

// Your dad and his brother are the children of your grandparents; each has a child
const family = [
  ...parentsOf(ME_ID, 'dad'),
  ...parentsOf('dad', 'grandpa', 'grandma'),
  ...parentsOf('uncle', 'grandpa', 'grandma'),
  ...parentsOf('ben', 'uncle'),
];

describe('ties worked out from the ones set', () => {
  it("makes a child of your father's parents your uncle, and you their niece or nephew", () => {
    expect(what(family, ME_ID, 'uncle')).toBe('aunt-uncle');
    expect(what(family, 'uncle', ME_ID)).toBe('niece-nephew');
  });

  it('finds siblings, grandparents and cousins, from both ends', () => {
    expect(what(family, 'dad', 'uncle')).toBe('sibling');
    expect(what(family, ME_ID, 'grandpa')).toBe('grandparent');
    expect(what(family, 'grandma', 'ben')).toBe('grandchild');
    expect(what(family, ME_ID, 'ben')).toBe('cousin');
    expect(what(family, 'ben', ME_ID)).toBe('cousin');
  });

  it('works from a sibling tie when no grandparents were added', () => {
    const ties = [...parentsOf(ME_ID, 'dad'), tie('dad', 'uncle', 'sibling'), ...parentsOf('ben', 'uncle')];
    expect(what(ties, ME_ID, 'uncle')).toBe('aunt-uncle');
    expect(what(ties, ME_ID, 'ben')).toBe('cousin');
  });

  it('leaves a pair with any tie of its own as it is', () => {
    for (const kind of ['friend', 'parent', 'other'] as const) {
      expect(what([...family, tie('uncle', ME_ID, kind)], ME_ID, 'uncle')).toBeUndefined();
    }
  });

  it('does not guess: a grandparent alone leaves their child a parent or an uncle', () => {
    const ties = [tie('grandpa', ME_ID, 'grandparent'), ...parentsOf('x', 'grandpa')];
    expect(what(ties, ME_ID, 'x')).toBeUndefined();
    expect(what([...ties, ...parentsOf(ME_ID, 'dad')], ME_ID, 'x')).toBeUndefined();
    // With both parents known, neither of them, so an uncle or aunt
    expect(what([...ties, ...parentsOf(ME_ID, 'dad', 'mum')], ME_ID, 'x')).toBe('aunt-uncle');
  });

  it("does not make a sibling's parent yours, or a partner's child", () => {
    const ties = [tie('sis', ME_ID, 'sibling'), ...parentsOf('sis', 'mum'), tie('mum', 'stepdad', 'partner')];
    expect(what(ties, ME_ID, 'mum')).toBeUndefined();
    expect(what([...parentsOf(ME_ID, 'mum'), tie('mum', 'stepdad', 'partner')], ME_ID, 'stepdad')).toBeUndefined();
    expect(what([...family, tie('uncle', 'wife', 'partner')], ME_ID, 'wife')).toBeUndefined();
  });

  it('keeps two half siblings of the same person apart', () => {
    const ties = [...parentsOf('a', 'mum'), ...parentsOf('b', 'mum', 'dad'), ...parentsOf('c', 'dad')];
    expect(what(ties, 'a', 'b')).toBe('sibling');
    expect(what(ties, 'a', 'c')).toBeUndefined();
  });

  it('does not count a step sibling as a brother or sister', () => {
    const ties = [
      tie('a', 'b', 'step-sibling'),
      tie('b', 'c', 'sibling'),
      tie('a', 'c', 'step-sibling'),
      ...parentsOf(ME_ID, 'a'),
    ];
    expect(what(ties, ME_ID, 'b')).toBeUndefined();
    expect(what(ties, ME_ID, 'c')).toBeUndefined();
  });

  it('gives a full sibling the uncle that was set on the other', () => {
    const ties = [
      ...parentsOf(ME_ID, 'mum', 'dad'),
      ...parentsOf('sis', 'mum', 'dad'),
      tie('uncle', ME_ID, 'aunt-uncle'),
      ...parentsOf('ben', 'uncle'),
    ];
    expect(what(ties, 'sis', 'uncle')).toBe('aunt-uncle');
    expect(what(ties, 'sis', 'ben')).toBe('cousin');
  });

  it('is kept until the ties change', () => {
    expect(getDeducedTies(family)).toBe(getDeducedTies(family));
    expect(getDeducedTies([...family])).not.toBe(getDeducedTies(family));
  });
});
