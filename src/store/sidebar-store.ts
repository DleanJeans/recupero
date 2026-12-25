import AsyncStorage from '@react-native-async-storage/async-storage';
import { v4 as uuidv4 } from 'uuid';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { DEFAULT_SIDEBAR_SECTIONS, SIDEBAR_SCREENS } from '../data/sidebar-screens';
import type { SidebarLayout, SidebarPhoneView, SidebarSide } from '../types/sidebar';
import { removeSidebarSection, resolveSidebarLayout, toggleSidebarScreen } from '../utils/sidebar-layout-utils';

export const SIDEBAR_STORAGE_KEY = 'recupero-sidebar';

interface SidebarStore {
  /** The user's layout; null until they change something, so the starting order can still improve. */
  layout: SidebarLayout | null;
  /** Wide windows: the sidebar is slid in beside the page. Kept per device, not synced. */
  open: boolean;
  /** Phone only: what ☰ opens, the narrow icon strip or the full list, as last used. Kept per device. */
  phoneView: SidebarPhoneView;
  /** Phone only: a rail of icons stays beside the page, instead of opening with the ☰ button. */
  alwaysShow: boolean;
  /** Phone only: the side the panel and the rail are on. */
  side: SidebarSide;
  /** Phone rail only: names under the icons. */
  showNames: boolean;
  /** Counts, times and dots beside the screens. */
  liveValues: boolean;
  setLayout: (layout: SidebarLayout) => void;
  toggleScreen: (id: string) => void;
  addSection: () => void;
  renameSection: (sectionId: string, name: string) => void;
  removeSection: (sectionId: string) => void;
  setOpen: (open: boolean) => void;
  setPhoneView: (phoneView: SidebarPhoneView) => void;
  setAlwaysShow: (alwaysShow: boolean) => void;
  setSide: (side: SidebarSide) => void;
  setShowNames: (showNames: boolean) => void;
  setLiveValues: (liveValues: boolean) => void;
  reset: () => void;
}

/** A saved layout as this version shows it. */
export function getSidebarLayout(layout: SidebarLayout | null): SidebarLayout {
  return resolveSidebarLayout(layout ?? { sections: [], hidden: [] }, SIDEBAR_SCREENS, DEFAULT_SIDEBAR_SECTIONS);
}

const DEFAULTS = {
  layout: null,
  alwaysShow: false,
  phoneView: 'mini',
  side: 'left',
  showNames: true,
  liveValues: true,
} as const;

export const useSidebarStore = create<SidebarStore>()(
  persist(
    set => {
      const change = (edit: (layout: SidebarLayout) => SidebarLayout) =>
        set(state => ({ layout: edit(getSidebarLayout(state.layout)) }));
      return {
        ...DEFAULTS,
        open: false,
        setLayout: layout => set({ layout }),
        toggleScreen: id => change(layout => toggleSidebarScreen(layout, SIDEBAR_SCREENS, id)),
        addSection: () =>
          change(layout => ({
            ...layout,
            sections: [...layout.sections, { id: uuidv4(), name: 'New section', items: [] }],
          })),
        renameSection: (sectionId, name) =>
          change(layout => ({
            ...layout,
            sections: layout.sections.map(section =>
              section.id === sectionId ? { ...section, name: name.trim() || section.name } : section,
            ),
          })),
        removeSection: sectionId => change(layout => removeSidebarSection(layout, sectionId)),
        setOpen: open => set({ open }),
        setPhoneView: phoneView => set({ phoneView }),
        setAlwaysShow: alwaysShow => set({ alwaysShow }),
        setSide: side => set({ side }),
        setShowNames: showNames => set({ showNames }),
        setLiveValues: liveValues => set({ liveValues }),
        reset: () => set(DEFAULTS),
      };
    },
    { name: SIDEBAR_STORAGE_KEY, storage: createJSONStorage(() => AsyncStorage) },
  ),
);
