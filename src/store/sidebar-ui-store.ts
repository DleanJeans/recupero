import { create } from 'zustand';

interface SidebarUiStore {
  /** Over the page: the phone's icon strip, the All screens panel, or that panel in Customize mode. */
  panel: 'closed' | 'mini' | 'all' | 'edit';
  openPanel: (mode: 'mini' | 'all' | 'edit') => void;
  closePanel: () => void;
  /** The web sidebar is being customized in place. */
  editingSidebar: boolean;
  setEditingSidebar: (editing: boolean) => void;
}

export const useSidebarUiStore = create<SidebarUiStore>()(set => ({
  panel: 'closed',
  openPanel: panel => set({ panel }),
  closePanel: () => set({ panel: 'closed' }),
  editingSidebar: false,
  setEditingSidebar: editingSidebar => set({ editingSidebar }),
}));
