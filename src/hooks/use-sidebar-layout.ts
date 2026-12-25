import { useMemo } from 'react';
import { getSidebarLayout, useSidebarStore } from '../store/sidebar-store';
import type { SidebarLayout } from '../types/sidebar';

/** The user's sidebar layout, matched to the screens this version has. */
export function useSidebarLayout(): SidebarLayout {
  const saved = useSidebarStore(state => state.layout);
  return useMemo(() => getSidebarLayout(saved), [saved]);
}
