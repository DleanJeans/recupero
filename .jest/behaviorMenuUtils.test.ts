import { readFileSync } from 'node:fs';
import { getEditScreen, getQuickMenuPosition, QUICK_MENU_WIDTH } from '../src/utils/behavior-menu-utils';

const window = { width: 412, height: 915 };
const insets = { top: 24, bottom: 48 };

describe('behaviour card quick menu (REC-188)', () => {
  it('opens under the finger', () => {
    expect(getQuickMenuPosition({ x: 100, y: 300 }, 200, window, insets)).toEqual({ left: 80, top: 308 });
  });

  it('opens above the finger when the bottom has no room', () => {
    expect(getQuickMenuPosition({ x: 100, y: 800 }, 200, window, insets).top).toBe(592);
  });

  it('stays on screen at the edges', () => {
    expect(getQuickMenuPosition({ x: 2, y: 300 }, 200, window, insets).left).toBe(8);
    expect(getQuickMenuPosition({ x: 410, y: 300 }, 200, window, insets).left).toBe(412 - QUICK_MENU_WIDTH - 8);
    expect(getQuickMenuPosition({ x: 100, y: 100 }, 900, window, insets).top).toBe(32);
  });

  it('edits meals and batches on their own forms', () => {
    const batch = {} as NonNullable<Parameters<typeof getEditScreen>[0]['batch']>;
    const meal = {} as NonNullable<Parameters<typeof getEditScreen>[0]['meal']>;
    expect(getEditScreen({})).toBe('BehaviorForm');
    expect(getEditScreen({ meal })).toBe('MealForm');
    expect(getEditScreen({ meal, batch })).toBe('MealBatchForm');
  });

  it('lists Log, 2-minute, Edit, then Details', () => {
    const source = readFileSync('src/screens/home-screen/components/behavior-quick-menu.tsx', 'utf8');
    const rows = [...source.matchAll(/icon="([a-z-]+)-outline"/g)].map(match => match[1]);
    expect(rows).toEqual(['add-circle', 'stopwatch', 'create', 'time']);
    expect(source).toContain("'2-minute'");
  });
});
