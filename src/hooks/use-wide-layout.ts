import { useCallback, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { useNavLayout } from './use-nav-layout';

/** True on wide or landscape windows (side rail or sidebar); false on phone portrait. */
export function useIsWide(): boolean {
  return useNavLayout() !== 'bottom';
}

/** Width of a view, measured on layout. Pass `onLayout` to the view. */
export function useMeasuredWidth(): [number, (e: LayoutChangeEvent) => void] {
  const [width, setWidth] = useState(0);
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    setWidth(prev => (prev === w ? prev : w));
  }, []);
  return [width, onLayout];
}
