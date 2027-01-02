import { useCallback, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';

/** Width and height of a view, measured on layout (0 until then). Pass `onLayout` to the view. */
export function useMeasuredSize(): [{ width: number; height: number }, (e: LayoutChangeEvent) => void] {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const width = Math.round(e.nativeEvent.layout.width);
    const height = Math.round(e.nativeEvent.layout.height);
    setSize(previous => (previous.width === width && previous.height === height ? previous : { width, height }));
  }, []);
  return [size, onLayout];
}
