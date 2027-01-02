/**
 * Follows one visit to a screen opened from the sidebar (REC-194). It lasts while that screen, or a page opened
 * from it, is in view: until another sidebar screen is on top, and not counting time away from the app.
 */
export interface VisitHandlers {
  /** A visit began. */
  onOpen: (screenId: string, at: number) => void;
  /** A stretch of a visit ended; `since` is when it began. */
  onTime: (screenId: string, since: number, ms: number) => void;
}

interface Target {
  screenId: string;
  route: string;
}

export function createVisitTracker(
  handlers: VisitHandlers,
  isSidebarRoute: (routeName: string) => boolean,
  now: () => number = Date.now,
) {
  let pending: Target | null = null;
  let visit: (Target & { since: number | null }) | null = null;

  const pause = () => {
    if (!visit || visit.since == null) return;
    handlers.onTime(visit.screenId, visit.since, now() - visit.since);
    visit.since = null;
  };

  const end = () => {
    pause();
    visit = null;
  };

  const begin = (target: Target) => {
    const at = now();
    visit = { ...target, since: at };
    handlers.onOpen(target.screenId, at);
  };

  return {
    /** A sidebar tap. `alreadyShown`: the screen is on top already, so no route change will follow. */
    open(target: Target, alreadyShown: boolean) {
      pending = null;
      if (visit?.screenId === target.screenId && alreadyShown) return;
      end();
      if (alreadyShown) begin(target);
      else pending = target;
    },
    /** The stack changed; `routeNames` from the bottom up. */
    routesChanged(routeNames: readonly string[]) {
      const target = pending;
      pending = null;
      if (target && routeNames[routeNames.length - 1] === target.route) {
        begin(target);
        return;
      }
      if (visit && [...routeNames].reverse().find(isSidebarRoute) !== visit.route) end();
    },
    pause,
    resume() {
      if (visit && visit.since == null) visit.since = now();
    },
  };
}
