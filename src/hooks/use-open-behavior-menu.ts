import { useCallback } from 'react';
import type { GestureResponderEvent, View } from 'react-native';
import { type BehaviorMenuTarget, useBehaviorMenuStore } from '../store/behavior-menu-store';

/** Opens a behaviour's menu beside `view`, the card or row that was pressed. */
export function useOpenBehaviorMenu() {
  const open = useBehaviorMenuStore(state => state.open);
  return useCallback(
    (
      view: View | null | undefined,
      target: Pick<BehaviorMenuTarget, 'behaviorId' | 'page' | 'hasQuick'>,
      event?: GestureResponderEvent,
    ) => {
      const pageX = event?.nativeEvent.pageX;
      // `measure`, as its page coordinates match the press's and include the system bars
      view?.measure((_x, _y, width, height, x, y) => {
        // A keyboard or screen reader press has no finger: use the card's middle.
        open({ ...target, card: { x, y, width, height }, fingerX: pageX || x + width / 2 });
      });
    },
    [open],
  );
}
