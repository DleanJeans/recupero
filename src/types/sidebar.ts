/** One group of screens on the sidebar, in the user's order. Item ids point at SIDEBAR_SCREENS. */
export interface SidebarSection {
  id: string;
  name: string;
  items: string[];
}

/** Which screens show on the sidebar and in what order. Shared by the phone rail and the web sidebar. */
export interface SidebarLayout {
  sections: SidebarSection[];
  /** Left off the sidebar by hand (or from the start); still listed under All screens. */
  hidden: string[];
}

/** Which side of the phone the rail sits on. */
/** The phone's two sizes of the sidebar opened with ☰. */
export type SidebarPhoneView = 'mini' | 'all';

export type SidebarSide = 'left' | 'right';
