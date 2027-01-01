import { type RefObject, useEffect, useRef } from 'react';
import { Platform, type View } from 'react-native';
import { listenForZoom } from '../utils/web-zoom-utils';

/** Web: pinching a trackpad or Ctrl + scrolling over `frame` zooms what is in it instead of the whole page. */
export function useWebZoom(
  frame: RefObject<View | null>,
  onZoom: (factor: number, at: { x: number; y: number }) => void,
): void {
  const latest = useRef(onZoom);
  latest.current = onZoom;
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const element = frame.current as unknown as HTMLElement | null;
    if (!element) return;
    return listenForZoom(element, (factor, at) => latest.current(factor, at));
  }, [frame]);
}
