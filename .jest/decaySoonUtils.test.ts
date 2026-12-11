import type { BehaviorEntry } from '../src/types/behavior';
import { getDecaySoonItems } from '../src/utils/decay-soon-utils';

const HOUR = 3600000;
const now = Date.UTC(2026, 11, 11, 12);

function behavior(id: string, lastAgoHours: number, extra: Partial<BehaviorEntry> = {}): BehaviorEntry {
  const ts = now - lastAgoHours * HOUR;
  return {
    id,
    name: id,
    type: 'desirable',
    xpEnabled: true,
    xpDecay: { every: 6, unit: 'hours' },
    logs: Array.from({ length: 10 }, (_, i) => ({ id: `${id}${i}`, timestamp: ts - i * 60000 })),
    lastTimestamp: ts,
    archivedAt: null,
    ...extra,
  } as unknown as BehaviorEntry;
}

describe('getDecaySoonItems', () => {
  it('lists behaviors in the amber/red window, soonest first', () => {
    const items = getDecaySoonItems([behavior('calm', 1), behavior('amber', 4), behavior('red', 5.5)], now);
    expect(items.map(item => item.behavior.id)).toEqual(['red', 'amber']);
    expect(items[0].urgency).toBe('urgent');
    expect(items[1].urgency).toBe('soon');
    expect(items[0].msLeft).toBeCloseTo(0.5 * HOUR, -3);
    expect(items[0].xp).toBeGreaterThan(items[0].after);
  });

  it('leaves out undesirable, archived, private (when hidden) and no-decay behaviors', () => {
    const items = getDecaySoonItems(
      [
        behavior('bad', 5, { type: 'undesirable' }),
        behavior('gone', 5, { archivedAt: 1 } as Partial<BehaviorEntry>),
        behavior('secret', 5, { private: true }),
        behavior('off', 5, { xpDecay: undefined }),
      ],
      now,
      0,
      true,
    );
    expect(items).toEqual([]);
  });

  it('skips behaviors with nothing left to lose', () => {
    expect(getDecaySoonItems([behavior('empty', 5, { logs: [] })], now)).toEqual([]);
  });
});
