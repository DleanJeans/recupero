/**
 * What the sidebar looks like:
 * - phone: a slim rail of icons with names, on the side the user picked (portrait, narrow windows)
 * - rail: icon-only column on the left (windows at least RAIL_MIN_WIDTH wide, any orientation)
 * - sidebar: labelled column on the left (desktop browser windows)
 */
export type NavLayout = 'phone' | 'rail' | 'sidebar';

export const RAIL_MIN_WIDTH = 600;
export const SIDEBAR_MIN_WIDTH = 1100;

export function getNavLayout(width: number, _height?: number): NavLayout {
  if (width >= SIDEBAR_MIN_WIDTH) return 'sidebar';
  if (width >= RAIL_MIN_WIDTH) return 'rail';
  return 'phone';
}

/**
 * Whether the sidebar shows beside the current screen. On the phone it only sits beside the sidebar's own screens, so
 * logs and forms get the full width; on wide web windows it stays beside every screen, so opening one never turns the
 * window into a full-screen page.
 */
export function shouldShowSideNav(layout: NavLayout, onSidebarRoute: boolean, isWeb: boolean): boolean {
  return onSidebarRoute || (isWeb && layout !== 'phone');
}

/** Width the rail or sidebar takes from the side of the window: 0 when it is hidden. */
export function sideNavWidth(layout: NavLayout, shown: boolean, sidebarWidth: number, phoneNames = true): number {
  if (!shown) return 0;
  if (layout === 'phone') return phoneNames ? PHONE_RAIL_WIDTH : PHONE_RAIL_ICON_WIDTH;
  return layout === 'sidebar' ? sidebarWidth : RAIL_WIDTH;
}

/** On the web, running timers sit in the side rail or sidebar instead of floating over the page. */
export function timerPillInSidebar(layout: NavLayout, isWeb: boolean): boolean {
  return isWeb && layout !== 'phone';
}

/** "/" focuses the header search on the web, unless you are already typing somewhere or holding a modifier. */
export function isSearchShortcut(
  event: { key: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean },
  targetTagName: string | undefined,
  targetEditable: boolean,
): boolean {
  if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return false;
  if (targetEditable) return false;
  const tag = targetTagName?.toUpperCase();
  return tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT';
}

/** The phone's rail, with and without names under the icons. */
export const PHONE_RAIL_WIDTH = 60;
export const PHONE_RAIL_ICON_WIDTH = 52;
export const RAIL_WIDTH = 68;
export const SIDEBAR_DEFAULT_WIDTH = 232;
export const SIDEBAR_MIN_LABEL_WIDTH = 180;
export const SIDEBAR_MAX_WIDTH = 360;
/** Dragged narrower than this, the sidebar snaps to the icon-only rail. */
export const SIDEBAR_SNAP_WIDTH = 130;

/** Width the sidebar settles at after a drag: the icon rail, or a labelled width within bounds. */
export function settleSidebarWidth(width: number): number {
  if (!Number.isFinite(width)) return SIDEBAR_DEFAULT_WIDTH;
  if (width < SIDEBAR_SNAP_WIDTH) return RAIL_WIDTH;
  return Math.round(Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_LABEL_WIDTH, width)));
}

/** Width shown while the edge is being dragged: follows the pointer, but stays between the rail and the max. */
export function dragSidebarWidth(startWidth: number, dx: number): number {
  return Math.min(SIDEBAR_MAX_WIDTH, Math.max(RAIL_WIDTH, startWidth + dx));
}

/** Labels show once the sidebar is wide enough to hold them. */
export function sidebarShowsLabels(width: number): boolean {
  return width >= SIDEBAR_SNAP_WIDTH;
}
