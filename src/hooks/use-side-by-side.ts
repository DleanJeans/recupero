import { Platform, useWindowDimensions } from 'react-native';
import { useIsLandscape } from './use-is-landscape';
import { useIsWide } from './use-wide-layout';

/** A landscape web window at least `minWidth` wide, with room for panes side by side. */
export function useSideBySide(minWidth: number): boolean {
  const { width } = useWindowDimensions();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  return Platform.OS === 'web' && wide && landscape && width >= minWidth;
}
