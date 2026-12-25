import { useWindowDimensions } from 'react-native';
import { isLandscape } from '../utils/wide-layout-utils';

/** True when the window is wider than it is tall. The web version also ignores the on-screen keyboard. */
export function useIsLandscape(): boolean {
  const { width, height } = useWindowDimensions();
  return isLandscape(width, height);
}
