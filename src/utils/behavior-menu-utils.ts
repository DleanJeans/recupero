import type { BehaviorEntry } from '../types/behavior';

export const QUICK_MENU_WIDTH = 200;
const EDGE = 8;
/** The menu starts a little left of the finger, so its icons sit under it. */
const FINGER_OFFSET = 20;

/** A box in window coordinates. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Where a card's quick menu goes, without covering the card: below it, above it when there is no room, else beside
 * it. A card with no free side is covered as little as the screen allows.
 */
export function getQuickMenuPosition(
  card: Rect,
  fingerX: number,
  menuHeight: number,
  window: { width: number; height: number },
  insets: { top: number; bottom: number },
): { left: number; top: number } {
  const highest = insets.top + EDGE;
  const lowest = window.height - insets.bottom - EDGE;
  const rightmost = window.width - QUICK_MENU_WIDTH - EDGE;
  const onScreen = (top: number) => Math.max(highest, Math.min(top, lowest - menuHeight));
  const left = Math.max(EDGE, Math.min(fingerX - FINGER_OFFSET, rightmost));

  const below = card.y + card.height + EDGE;
  if (below + menuHeight <= lowest) return { left, top: Math.max(highest, below) };
  const above = card.y - EDGE - menuHeight;
  if (above >= highest) return { left, top: onScreen(above) };

  const rightOf = card.x + card.width + EDGE;
  if (rightOf <= rightmost) return { left: rightOf, top: onScreen(card.y) };
  const leftOf = card.x - EDGE - QUICK_MENU_WIDTH;
  if (leftOf >= EDGE) return { left: leftOf, top: onScreen(card.y) };

  const moreRoomBelow = lowest - below >= card.y - EDGE - highest;
  return { left, top: onScreen(moreRoomBelow ? lowest - menuHeight : highest) };
}

/** The form a behaviour is edited on. Meals and their batches have their own. */
export function getEditScreen(
  behavior: Pick<BehaviorEntry, 'batch' | 'meal'>,
): 'MealBatchForm' | 'MealForm' | 'BehaviorForm' {
  if (behavior.batch) return 'MealBatchForm';
  return behavior.meal ? 'MealForm' : 'BehaviorForm';
}
