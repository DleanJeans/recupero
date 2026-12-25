import { useSidebarStore } from '../store/sidebar-store';
import { floatingCardInsets } from '../utils/wide-layout-utils';
import { useIsWide } from './use-wide-layout';

/** Left and right of a card floating over the page, so it sits beside the rail or sidebar instead of on top of it. */
export function useFloatingInsets(edgeGap: number, sideNavWidth: number): { left: number; right: number } {
  const wide = useIsWide();
  const phoneSide = useSidebarStore(state => state.side);
  return floatingCardInsets(edgeGap, sideNavWidth, wide ? 'left' : phoneSide);
}
