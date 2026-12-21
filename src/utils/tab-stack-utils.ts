/** A route in the root stack, as the navigator keeps it (only the fields this needs). */
export interface StackRouteLike {
  name: string;
  key?: string;
  params?: object;
}

/**
 * Routes after opening a tab from the bottom nav or side rail: the tab goes on top (so Back returns to where you
 * were), and any older copy of that same tab is taken out of the stack. Without this, every tab tap left another
 * copy mounted underneath, each one still redrawing on every log and timer tick, so the app got slower the longer
 * it was used. The other routes keep their keys, so their screens stay mounted as they were.
 */
export function routesWithTabOnTop<R extends StackRouteLike>(
  routes: readonly R[],
  tabName: string,
): { routes: (R | { name: string })[]; index: number } {
  const kept = routes.filter(route => route.name !== tabName);
  const next = [...kept, { name: tabName }];
  return { routes: next, index: next.length - 1 };
}
