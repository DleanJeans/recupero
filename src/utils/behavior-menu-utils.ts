import type { BehaviorEntry } from '../types/behavior';

export const QUICK_MENU_WIDTH = 200;
const EDGE = 8;
/** The menu starts a little left of the finger, so its icons sit under it. */
const FINGER_OFFSET = 20;

export interface Point {
  x: number;
  y: number;
}

/** Where a quick menu opened at `anchor` goes: under the finger, above it when there is no room, on screen always. */
export function getQuickMenuPosition(
  anchor: Point,
  menuHeight: number,
  window: { width: number; height: number },
  insets: { top: number; bottom: number },
): { left: number; top: number } {
  const lowest = window.height - insets.bottom - EDGE;
  const below = anchor.y + EDGE;
  const top = below + menuHeight <= lowest ? below : anchor.y - EDGE - menuHeight;
  return {
    left: Math.max(EDGE, Math.min(anchor.x - FINGER_OFFSET, window.width - QUICK_MENU_WIDTH - EDGE)),
    top: Math.max(insets.top + EDGE, top),
  };
}

/** The form a behaviour is edited on. Meals and their batches have their own. */
export function getEditScreen(
  behavior: Pick<BehaviorEntry, 'batch' | 'meal'>,
): 'MealBatchForm' | 'MealForm' | 'BehaviorForm' {
  if (behavior.batch) return 'MealBatchForm';
  return behavior.meal ? 'MealForm' : 'BehaviorForm';
}
