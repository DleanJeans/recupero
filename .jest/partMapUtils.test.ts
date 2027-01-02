import type { Part, PartRole } from '../src/types/part';
import { layoutBody, layoutPartsMap, spreadNodes } from '../src/utils/part-map-utils';

const make = (role: PartRole, count: number, values: Partial<Part> = {}): Part[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `${role}${index}`,
    name: `${role} ${index}`,
    icon: '🧐',
    role,
    sensations: [],
    sits: 1,
    createdAt: 0,
    ...values,
  }));

const SIZES: [string, number, number][] = [
  ['phone', 388, 560],
  ['sideways', 520, 270],
  ['web', 740, 600],
];

describe.each(SIZES)('the parts map on %s', (_, width, height) => {
  it.each([1, 2, 3, 5, 8])('keeps %i parts of every kind apart and inside', count => {
    const roles: PartRole[] = ['manager', 'firefighter', 'exile'];
    const parts = [...roles.flatMap(role => make(role, count)), ...make('unknown', Math.min(count, 2))];
    const { nodes } = layoutPartsMap(parts, width, height);
    expect(nodes).toHaveLength(parts.length);
    for (const node of nodes) {
      expect(node.x - node.size / 2).toBeGreaterThanOrEqual(0);
      expect(node.x + node.size / 2).toBeLessThanOrEqual(width);
      expect(node.y - node.size / 2).toBeGreaterThanOrEqual(-4);
      expect(node.y + node.size / 2).toBeLessThanOrEqual(height);
    }
    for (const [index, a] of nodes.entries()) {
      for (const b of nodes.slice(index + 1)) {
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(Math.min(a.size, b.size) - 2);
      }
    }
  });
});

describe('lines on the map', () => {
  it('brightens with each sitting up to three, and shows who a part guards', () => {
    const [exile] = make('exile', 1);
    const guard = { ...make('manager', 1)[0], guardsId: exile.id, sits: 9 };
    const { lines } = layoutPartsMap([guard, exile], 388, 560);
    expect(lines.map(line => line.key)).toEqual(['manager0', 'manager0-guards']);
    expect(lines[0].opacity).toBeCloseTo(0.76);
  });

  it('shows question marks only while nobody is on it', () => {
    expect(layoutPartsMap([], 388, 560).ghosts).toHaveLength(3);
    expect(layoutPartsMap(make('manager', 1), 388, 560).ghosts).toHaveLength(0);
  });
});

it('centres a short last row', () => {
  const [a, b, c] = spreadNodes(3, { x: 0, y: 0, width: 200, height: 190 }, 64);
  expect(a.y).toBe(b.y);
  expect(c.x).toBe(100);
});

describe('the body view', () => {
  it('leaves out parts without a spot and keeps names apart', () => {
    const felt = make('manager', 8, { body: 'chest' });
    const { tags } = layoutBody([...felt, ...make('exile', 1)], 388, 560);
    expect(tags).toHaveLength(8);
    for (const side of ['left', 'right']) {
      const ys = tags.filter(tag => tag.side === side).map(tag => tag.tag.y);
      for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(53);
      for (const y of ys) expect(y).toBeLessThanOrEqual(560 - 24);
    }
  });
});
