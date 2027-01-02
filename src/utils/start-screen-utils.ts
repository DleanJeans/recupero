import { DEFAULT_ROUTE, getSidebarScreen, SIDEBAR_SCREENS, type SidebarScreen } from '../data/sidebar-screens';
import type { LastScreenRoute } from './last-screen-utils';

/** The start-up screen setting's default: open on the screen the app was last closed on. */
export const LAST_SCREEN = 'last';

/** The screens that can be picked to start on: every sidebar entry that is a screen of its own. */
export function getStartScreenOptions(): SidebarScreen[] {
  return SIDEBAR_SCREENS.filter(screen => screen.route != null);
}

/**
 * The stack to open a chosen start-up screen with, Back leading to the default screen. Undefined for "last screen",
 * and for a saved id that is no longer a screen.
 */
export function getStartRoutes(startScreen: string): LastScreenRoute[] | undefined {
  const route = getSidebarScreen(startScreen)?.route;
  if (!route) return undefined;
  return route === DEFAULT_ROUTE ? [{ name: route }] : [{ name: DEFAULT_ROUTE }, { name: route }];
}

/**
 * Whether a launch may return by itself to the screen last open, or open Patch notes after an update. Off on iPhone
 * (REC-197): the app froze there reopening on Patch notes, and reopening it froze it again.
 */
export function reopensScreens(os: string): boolean {
  return os !== 'ios';
}
