import { formatSavedAge, savedAgeTier, splitSavedFabs } from '../src/utils/saved-fab-utils';

const logs = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, savedAt: i }));

describe('splitSavedFabs', () => {
  it('shows nothing for no saved logs', () => {
    expect(splitSavedFabs([])).toEqual({ shown: [], overflow: 0 });
  });

  it('shows up to 3 oldest-first with no overflow', () => {
    const { shown, overflow } = splitSavedFabs(logs(3));
    expect(shown.map(p => p.id)).toEqual(['p0', 'p1', 'p2']);
    expect(overflow).toBe(0);
  });

  it('shows the 2 newest plus overflow count when there are more than 3', () => {
    const { shown, overflow } = splitSavedFabs(logs(5));
    expect(shown.map(p => p.id)).toEqual(['p3', 'p4']);
    expect(overflow).toBe(3);
  });
});

const NOW = 1_000_000_000_000;
const H = 3600000;
const D = 24 * H;

describe('formatSavedAge', () => {
  it('formats short ages', () => {
    expect(formatSavedAge(NOW - 10000, NOW)).toBe('now');
    expect(formatSavedAge(NOW - 5 * 60000, NOW)).toBe('5m');
    expect(formatSavedAge(NOW - 2 * H, NOW)).toBe('2h');
    expect(formatSavedAge(NOW - 3 * D, NOW)).toBe('3d');
    expect(formatSavedAge(NOW - 21 * D, NOW)).toBe('3w');
    expect(formatSavedAge(NOW - 90 * D, NOW)).toBe('3mo');
  });
});

describe('savedAgeTier', () => {
  it('tiers by days', () => {
    expect(savedAgeTier(NOW - 2 * D, NOW)).toBe('fresh');
    expect(savedAgeTier(NOW - 3 * D, NOW)).toBe('old');
    expect(savedAgeTier(NOW - 7 * D, NOW)).toBe('stale');
  });
});
