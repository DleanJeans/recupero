import { useWindowDimensions } from 'react-native';
import { getNavLayout, type NavLayout } from '../utils/nav-layout-utils';

/** The slim rail on phones, a wider rail or sidebar on wide and landscape windows. */
export function useNavLayout(): NavLayout {
  const { width, height } = useWindowDimensions();
  return getNavLayout(width, height);
}
