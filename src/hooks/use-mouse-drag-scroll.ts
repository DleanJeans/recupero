import { type RefObject, useEffect } from 'react';
import { Platform, type ScrollView, type View } from 'react-native';

/** Web: lets a mouse drag a horizontal ScrollView, which browsers only do for touch and trackpads. */
export function useMouseDragScroll(frame: RefObject<View | null>, scroll: RefObject<ScrollView | null>): void {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const element = frame.current as unknown as HTMLElement | null;
    if (!element) return;
    let drag: { x: number; left: number } | undefined;
    const node = () => scroll.current?.getScrollableNode() as unknown as HTMLElement | undefined;
    const down = (event: MouseEvent) => {
      const target = node();
      if (event.button !== 0 || !target) return;
      drag = { x: event.clientX, left: target.scrollLeft };
      // Keeps the drag from selecting the labels.
      event.preventDefault();
    };
    const move = (event: MouseEvent) => {
      const target = node();
      if (drag && target) target.scrollLeft = drag.left + drag.x - event.clientX;
    };
    const up = () => {
      drag = undefined;
    };
    element.style.cursor = 'grab';
    element.addEventListener('mousedown', down);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
    return () => {
      element.removeEventListener('mousedown', down);
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
    };
  }, [frame, scroll]);
}
