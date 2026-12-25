import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { useSidebarButton } from '../../hooks/use-sidebar-button';
import { useIsWide } from '../../hooks/use-wide-layout';
import { useSidebarStore } from '../../store/sidebar-store';
import { useSidebarUiStore } from '../../store/sidebar-ui-store';
import { Colors } from '../../utils/colors';
import type { SidebarButtonSpot } from '../../utils/nav-layout-utils';
import { Button } from '../button';

/**
 * ☰ in the header of a main screen. On the phone it opens the sidebar over the page, at the size last used; on wide windows it slides the
 * sidebar in or out. Put one at each end of the header: only the one on the sidebar's side shows.
 */
export function SidebarMenuButton({ spot }: { spot: SidebarButtonSpot }) {
  const shownSpot = useSidebarButton();
  const wide = useIsWide();
  const open = useSidebarStore(state => state.open);
  const setOpen = useSidebarStore(state => state.setOpen);
  const openPanel = useSidebarUiStore(state => state.openPanel);
  const setEditingSidebar = useSidebarUiStore(state => state.setEditingSidebar);
  if (shownSpot !== spot) return null;

  const press = () => {
    if (!wide) {
      openPanel(useSidebarStore.getState().phoneView);
      return;
    }
    setEditingSidebar(false);
    setOpen(!open);
  };
  return (
    <Button
      variant="icon"
      onPress={press}
      accessibilityLabel={wide && open ? 'Hide the sidebar' : 'Open the sidebar'}
    >
      <Ionicons
        name="menu"
        size={28}
        color={Colors.text.primary}
      />
    </Button>
  );
}
