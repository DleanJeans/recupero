import { readFileSync } from 'node:fs';
import { getEditScreen, getQuickMenuPosition, QUICK_MENU_WIDTH } from '../src/utils/behavior-menu-utils';

const window = { width: 412, height: 915 };
const insets = { top: 24, bottom: 48 };

describe('behaviour card quick menu (REC-188)', () => {
  const card = { x: 16, y: 260, width: 380, height: 100 };

  it('opens below the card, by the finger', () => {
    expect(getQuickMenuPosition(card, 100, 200, window, insets)).toEqual({ left: 80, top: 368 });
  });

  it('opens above the card when the bottom has no room', () => {
    expect(getQuickMenuPosition({ ...card, y: 700 }, 100, 200, window, insets).top).toBe(492);
  });

  it('opens beside the card when there is no room above or below', () => {
    const screen = { width: 915, height: 412 };
    const left = { x: 16, y: 150, width: 430, height: 100 };
    expect(getQuickMenuPosition(left, 100, 220, screen, insets)).toEqual({ left: 454, top: 136 });
    expect(getQuickMenuPosition({ ...left, x: 470 }, 500, 220, screen, insets)).toEqual({ left: 262, top: 136 });
  });

  it('never covers the card when it has a free side', () => {
    for (let y = 24; y <= 767; y += 13) {
      const { top } = getQuickMenuPosition({ ...card, y }, 100, 200, window, insets);
      expect(top + 200 <= y || top >= y + card.height).toBe(true);
    }
  });

  it('stays on screen at the edges and on a card with no free side', () => {
    expect(getQuickMenuPosition(card, 2, 200, window, insets).left).toBe(8);
    expect(getQuickMenuPosition(card, 410, 200, window, insets).left).toBe(412 - QUICK_MENU_WIDTH - 8);
    expect(getQuickMenuPosition({ ...card, y: 100, height: 700 }, 100, 200, window, insets).top).toBe(32);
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
