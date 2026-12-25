import { useRoute } from '@react-navigation/native';
import { isSidebarRoute } from '../data/sidebar-screens';
import { useSidebarStore } from '../store/sidebar-store';
import { getSidebarButtonSpot, type SidebarButtonSpot } from '../utils/nav-layout-utils';
import { useNavLayout } from './use-nav-layout';

/** Which end of this screen's header has the ☰ button; undefined when the screen has none. */
export function useSidebarButton(): SidebarButtonSpot | undefined {
  const layout = useNavLayout();
  const { name } = useRoute();
  const alwaysShow = useSidebarStore(state => state.alwaysShow);
  const side = useSidebarStore(state => state.side);
  return getSidebarButtonSpot(layout, isSidebarRoute(name), alwaysShow, side);
}
