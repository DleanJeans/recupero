import { create } from 'zustand';

interface SidebarUiStore {
  /** The All screens panel over the page, or the same panel in Customize mode. */
  panel: 'closed' | 'all' | 'edit';
  openPanel: (mode: 'all' | 'edit') => void;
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
