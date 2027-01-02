import type { PersonContact, PersonGroup, PersonTie, TieKind } from '../src/types/person';
import { drawFamily, layoutFamily } from '../src/utils/family-layout';
import {
  buildCircleLayout,
  buildTreeLayout,
  describeTieKind,
  getMapControlsBottom,
  getMapGroups,
  getMapLines,
  getMyLink,
  getNextTurn,
  getTalkStrength,
  ME_ID,
  OTHERS_GROUP_ID,
  orientTie,
  turnLayout,
  zoomAt,
} from '../src/utils/people-map-utils';

const METRICS = { col: 92, row: 120, name: 37, rootName: 42, barTop: 46, barBottom: 30, barStep: 14 };

const tie = (aId: string, bId: string, kind: TieKind, feeling = 1, strength = 2, feelingBack?: number): PersonTie => ({
  id: `${aId}-${bId}`,
  aId,
  bId,
  kind,
  feeling,
  strength,
  feelingBack,
  createdAt: 0,
});

const group = (id: string, kind: 'family' | 'friends', memberIds: string[], mine = false): PersonGroup => ({
  id,
  name: id,
  emoji: '👥',
  kind,
  mine,
  memberIds,
  createdAt: 0,
});

// Made-up family: grandparents, two of their children with partners, and the grandchildren
const FAMILY_TIES = [
  tie('gpa', 'gma', 'partner'),
  tie('gpa', 'dad', 'parent'),
  tie('gma', 'dad', 'parent'),
  tie('gpa', 'aunt', 'parent'),
  tie('gma', 'aunt', 'parent'),
  tie('aunt', 'uncle', 'partner'),
  tie('aunt', 'cousin', 'parent'),
  tie('uncle', 'cousin', 'parent'),
  tie('dad', 'mom', 'partner'),
  tie('dad', ME_ID, 'parent'),
  tie('mom', ME_ID, 'parent'),
  tie('dad', 'sis', 'parent'),
  tie('mom', 'sis', 'parent'),
];
const FAMILY = ['gpa', 'gma', 'dad', 'mom', 'aunt', 'uncle', 'cousin', 'sis'];

describe('getTalkStrength', () => {
  it('is weak under 4 talks, medium under 12 and strong from 12', () => {
    expect(getTalkStrength(0)).toBe(1);
    expect(getTalkStrength(3)).toBe(1);
    expect(getTalkStrength(4)).toBe(2);
    expect(getTalkStrength(11)).toBe(2);
    expect(getTalkStrength(12)).toBe(3);
  });
});

describe('getMyLink', () => {
  const now = 100 * 86_400_000;
  const talks = (count: number): PersonContact[] =>
    Array.from({ length: count }, (_, i) => ({
      id: `c${i}`,
      personId: 'p',
      ts: now - i * 86_400_000,
      kind: 'message',
      source: 'manual',
    }));

  it('draws a grey line to everyone, as thick as how often you talk', () => {
    const link = getMyLink('p', [], talks(5), now);
    expect(link.feeling).toBe(0);
    expect(link.strength).toBe(2);
    expect(link.tie).toBeUndefined();
  });

  it('reads a tie stored the other way round from your side', () => {
    const link = getMyLink('p', [tie('p', ME_ID, 'friend', -1, 3, 2)], talks(0), now);
    expect(link.feeling).toBe(2);
    expect(link.feelingBack).toBe(-1);
    // Follows talks unless set by hand
    expect(link.strength).toBe(1);
  });

  it('keeps a strength set by hand', () => {
    const byHand = { ...tie(ME_ID, 'p', 'friend', 1, 3), strengthByHand: true };
    expect(getMyLink('p', [byHand], [], now).strength).toBe(3);
  });

  it('only counts talks from the last 90 days', () => {
    const old = talks(20).map(contact => ({ ...contact, ts: now - 200 * 86_400_000 }));
    expect(getMyLink('p', [], old, now).strength).toBe(1);
  });
});

describe('ties', () => {
  it('names a parent tie from each side', () => {
    const parent = tie('mom', 'kid', 'parent');
    expect(describeTieKind(parent, 'mom')).toBe('Child');
    expect(describeTieKind(parent, 'kid')).toBe('Parent');
  });

  it('only splits a line when the feelings differ', () => {
    expect(orientTie(tie('a', 'b', 'friend', 1, 2, 1), 'a').feelingBack).toBeUndefined();
    expect(orientTie(tie('a', 'b', 'friend', 1, 2, -2), 'b')).toMatchObject({ feeling: -2, feelingBack: 1 });
  });
});

describe('layoutFamily', () => {
  const spots = layoutFamily([ME_ID, ...FAMILY], FAMILY_TIES, ME_ID);
  const row = (id: string) => spots.get(id)?.row;
  const col = (id: string) => spots.get(id)?.col as number;

  it('puts each generation in its own row, oldest first', () => {
    expect(row('gpa')).toBe(0);
    expect(row('dad')).toBe(1);
    expect(row('uncle')).toBe(1);
    expect(row(ME_ID)).toBe(2);
    expect(row('cousin')).toBe(2);
  });

  it('keeps partners side by side and siblings together', () => {
    expect(Math.abs(col('dad') - col('mom'))).toBe(1);
    expect(Math.abs(col('aunt') - col('uncle'))).toBe(1);
    expect(Math.abs(col(ME_ID) - col('sis'))).toBe(1);
    // The aunt's family sits on the dad's side, not between the dad and the mom
    const aunt = col('aunt');
    expect(aunt < Math.min(col('dad'), col('mom')) || aunt > Math.max(col('dad'), col('mom'))).toBe(true);
  });

  it('centres parents over their children', () => {
    expect((col('dad') + col('mom')) / 2).toBeCloseTo((col(ME_ID) + col('sis')) / 2);
  });
});

describe('buildTreeLayout', () => {
  const groups = getMapGroups(
    [group('fam', 'family', FAMILY, true), group('tran', 'family', ['t1', 't2', 't3'])],
    [...FAMILY, 't1', 't2', 't3'],
  );
  const ties = [...FAMILY_TIES, tie('t1', 't2', 'partner'), tie('t1', 't3', 'parent'), tie('t2', 't3', 'parent')];

  it('puts other families in their own box to the right', () => {
    const layout = buildTreeLayout(groups, ties, new Set());
    expect(layout.boxes).toHaveLength(1);
    const right = Math.max(...FAMILY.map(id => layout.positions.get(id)?.x ?? 0));
    expect(layout.positions.get('t1')?.x).toBeGreaterThan(right);
    // Their youngest row lines up with yours
    expect(layout.positions.get('t3')?.y).toBe(layout.positions.get(ME_ID)?.y);
  });

  it('hides everyone below a folded person and offers to show them', () => {
    const layout = buildTreeLayout(groups, ties, new Set(['aunt']));
    expect(layout.positions.has('cousin')).toBe(false);
    expect(layout.folds).toEqual([expect.objectContaining({ personId: 'aunt', count: 1 })]);
  });

  it('hides who is only on the tree through a folded person’s children', () => {
    const more = [...ties, tie('cousin', 'inlaw', 'partner'), tie('gpa', 'dad', 'friend')];
    const layout = buildTreeLayout(groups, more, new Set(['aunt']));
    expect(layout.positions.has('inlaw')).toBe(false);
    expect(layout.positions.has('uncle')).toBe(true);
    expect(layout.folds).toEqual([expect.objectContaining({ personId: 'aunt', count: 2 })]);
  });

  it('draws plain lines: partners, a drop from the couple, the bar and one line per child', () => {
    expect(drawFamily([ME_ID, 'dad', 'mom', 'sis'], ties, METRICS, ME_ID).segments).toHaveLength(5);
  });

  it('joins two parents of the same child with a line, side by side, without a partner tie', () => {
    const own = [tie('mom', ME_ID, 'parent'), tie('aunt', ME_ID, 'aunt-uncle'), tie('dad', ME_ID, 'parent')];
    const ids = ['mom', 'aunt', 'dad'];
    const { positions, segments } = buildTreeLayout(getMapGroups([], ids), own, new Set());
    const mom = positions.get('mom') as { x: number; y: number };
    const dad = positions.get('dad') as { x: number; y: number };
    expect(Math.abs(mom.x - dad.x)).toBeLessThan(Math.abs(mom.x - (positions.get('aunt') as { x: number }).x) + 1);
    expect(segments).toContainEqual({
      x1: Math.min(mom.x, dad.x),
      y1: mom.y,
      x2: Math.max(mom.x, dad.x),
      y2: mom.y,
    });
  });
});

describe('buildCircleLayout', () => {
  const ids = Array.from({ length: 12 }, (_, i) => `f${i}`);

  it('shows the closest five of a group and a bubble for the rest', () => {
    const groups = getMapGroups([group('school', 'friends', ids)], ids);
    const layout = buildCircleLayout(groups, [], id => (id === 'f11' ? 3 : 1), new Set());
    expect(layout.positions.has('f11')).toBe(true);
    expect(layout.positions.size).toBe(6);
    expect(layout.bubbles).toEqual([expect.objectContaining({ groupId: 'school', count: 7 })]);
  });

  it('shows everyone of an opened group', () => {
    const groups = getMapGroups([group('school', 'friends', ids)], ids);
    const layout = buildCircleLayout(groups, [], () => 1, new Set(['school']));
    expect(layout.positions.size).toBe(13);
    expect(layout.bubbles).toHaveLength(0);
  });

  it('puts people in no group in their own slice', () => {
    const groups = getMapGroups([group('school', 'friends', ['a'])], ['a', 'b']);
    expect(groups.map(item => item.id)).toEqual(['school', OTHERS_GROUP_ID]);
  });
});

describe('getMapLines', () => {
  const groups = getMapGroups(
    [group('school', 'friends', ['a', 'b']), group('work', 'friends', ['c'])],
    ['a', 'b', 'c'],
  );
  const ties = [tie('a', 'b', 'friend'), tie('b', 'c', 'friend')];
  const layout = buildCircleLayout(groups, ties, () => 2, new Set());
  const myLink = (id: string) => getMyLink(id, ties, [], 0);
  const keys = (lines: ReturnType<typeof getMapLines>) => lines.filter(line => !line.dim).map(line => line.key);

  it('shows your lines and lines inside groups by default', () => {
    const lines = getMapLines({
      mode: 'circle',
      filter: 'group',
      positions: layout.positions,
      ties,
      mapGroups: groups,
      myLink,
    });
    expect(keys(lines).sort()).toEqual(['a-b', 'me-a', 'me-b', 'me-c']);
  });

  it('shows every line of a tapped person and fades the rest', () => {
    const lines = getMapLines({
      mode: 'circle',
      filter: 'mine',
      focusId: 'b',
      positions: layout.positions,
      ties,
      mapGroups: groups,
      myLink,
    });
    expect(keys(lines).sort()).toEqual(['a-b', 'b-c', 'me-b']);
  });

  it('draws friends on the family tree as plain dashed lines, and no colour for family', () => {
    const treeTies = [tie('dad', ME_ID, 'parent'), tie('dad', 'sis', 'parent'), tie('sis', ME_ID, 'friend')];
    const tree = buildTreeLayout(getMapGroups([], []), treeTies, new Set());
    const lines = getMapLines({
      mode: 'tree',
      filter: 'all',
      positions: tree.positions,
      ties: treeTies,
      mapGroups: [],
      myLink,
    });
    expect(lines).toEqual([expect.objectContaining({ key: `sis-${ME_ID}`, dashed: true })]);
  });

  it('joins relatives in two separate trees with a dashed line', () => {
    const two = getMapGroups(
      [group('le', 'family', ['l1', 'l2']), group('tran', 'family', ['t1', 't2'])],
      ['l1', 'l2', 't1', 't2'],
    );
    const treeTies = [tie('l1', 'l2', 'parent'), tie('t1', 't2', 'parent'), tie('l2', 't2', 'partner')];
    const tree = buildTreeLayout(two, treeTies, new Set());
    const lines = getMapLines({
      mode: 'tree',
      filter: 'all',
      positions: tree.positions,
      ties: treeTies,
      mapGroups: two,
      myLink,
    });
    expect(lines).toEqual([expect.objectContaining({ key: 'l2-t2', dashed: true })]);
  });
});

describe('turned family tree', () => {
  const ties = [tie('mum', ME_ID, 'parent'), tie('mum', 'sis', 'parent'), tie('dad', 'mum', 'ex-partner')];
  const groups = getMapGroups([], ['mum', 'dad', 'sis']);
  const upright = buildTreeLayout(groups, ties, new Set(), true);
  const spot = (layout: typeof upright, id: string) => layout.positions.get(id)!;

  it('goes one way, then the other, then upright', () => {
    expect([getNextTurn(0), getNextTurn(90), getNextTurn(-90)]).toEqual([90, -90, 0]);
  });

  it('puts parents beside their children, on either side', () => {
    const right = turnLayout(upright, 90);
    const left = turnLayout(upright, -90);
    expect(spot(right, 'mum').x).toBeGreaterThan(spot(right, ME_ID).x);
    expect(spot(left, 'mum').x).toBeLessThan(spot(left, ME_ID).x);
    // Brothers and sisters are one above the other
    expect(spot(right, 'sis').x).toBe(spot(right, ME_ID).x);
    expect([right.width, right.height]).toEqual([upright.height, upright.width]);
    expect(turnLayout(upright, 0)).toBe(upright);
  });

  it('keeps lines level or upright, and inside the map', () => {
    for (const turn of [90, -90] as const) {
      const turned = turnLayout(upright, turn);
      for (const { x1, y1, x2, y2 } of turned.segments) {
        expect(x1 === x2 || y1 === y2).toBe(true);
        expect(x1).toBeGreaterThanOrEqual(0);
        expect(x2).toBeGreaterThanOrEqual(x1);
        expect(y2).toBeLessThanOrEqual(turned.height);
        expect(y2).toBeGreaterThanOrEqual(y1);
      }
      // Ex-partners' line now runs down
      expect(turned.segments.some(segment => segment.broken && segment.x1 === segment.x2)).toBe(true);
    }
  });

  it('sits closer in columns than the upright tree', () => {
    const wide = buildTreeLayout(groups, ties, new Set());
    expect(upright.width).toBeLessThan(wide.width);
  });
});

describe('getMapControlsBottom', () => {
  it('stays at the bottom, and above the timer pills when some show', () => {
    expect(getMapControlsBottom(0)).toBe(10);
    expect(getMapControlsBottom(40)).toBe(56);
  });
});
