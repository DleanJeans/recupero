/** A route in the root stack, as the navigator keeps it (only the fields this needs). */
export interface StackRouteLike {
  name: string;
  key?: string;
  params?: object;
}

/** Sidebar screens kept mounted in the stack; opening one more drops the one opened longest ago. */
export const MAX_STACKED_TABS = 6;

/**
 * Routes after opening a screen from the sidebar: the tab goes on top (so Back returns to where you
 * were), and any older copy of that same tab is taken out of the stack. Without this, every tab tap left another
 * copy mounted underneath, each one still redrawing on every log and timer tick, so the app got slower the longer
 * it was used. The sidebar has many screens, so only the last MAX_STACKED_TABS of them stay. The other routes keep
 * their keys, so their screens stay mounted as they were.
 */
export function routesWithTabOnTop<R extends StackRouteLike>(
  routes: readonly R[],
  tabName: string,
  isTab: (routeName: string) => boolean = () => false,
): { routes: (R | { name: string })[]; index: number } {
  const others = routes.filter(route => route.name !== tabName);
  let extra = others.filter(route => isTab(route.name)).length - (MAX_STACKED_TABS - 1);
  const kept = others.filter(route => !(isTab(route.name) && extra-- > 0));
  const next = [...kept, { name: tabName }];
  return { routes: next, index: next.length - 1 };
}
