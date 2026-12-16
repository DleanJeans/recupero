import { useCallback, useState } from 'react';
import { type LayoutChangeEvent, useWindowDimensions } from 'react-native';
import { getColumns, isLandscape } from '../utils/wide-layout-utils';
import { useNavLayout } from './use-nav-layout';

/** True on wide windows (side rail or sidebar); false on phone portrait. Use useColumns for column counts. */
export function useIsWide(): boolean {
  return useNavLayout() !== 'bottom';
}

/** True when the window is wider than it is tall. */
export function useIsLandscape(): boolean {
  const { width, height } = useWindowDimensions();
  return isLandscape(width, height);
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

/**
 * The shared column rule (REC-60): 1 in portrait, 2 in landscape, 3 from THREE_COLUMN_MIN of content when
 * `maxCols` is 3. Pass `onLayout` to the view whose width decides it.
 */
export function useColumns(maxCols: 2 | 3 = 2): [1 | 2 | 3, (e: LayoutChangeEvent) => void, number] {
  const landscape = useIsLandscape();
  const [width, onLayout] = useMeasuredWidth();
  return [getColumns(landscape, width, maxCols), onLayout, width];
}
