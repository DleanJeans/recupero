/** A screen in the saved stack. */
export interface LastScreenRoute {
  name: string;
  params?: object;
}

/** Screens kept above the bottom one: enough for Back, without mounting a long history on launch. */
export const MAX_RESTORED_ABOVE_ROOT = 3;

/** Screens that only make sense right when they open: a report of the moment, a file shared once. */
const NEVER_RESTORED = new Set(['AwayReport', 'SharedPhoto']);

type Params = Record<string, unknown>;

/** A route without the params that should act only the first time. */
function withoutOneShotParams({ name, params }: LastScreenRoute): LastScreenRoute {
  if (!params) return { name };
  const { restock, ...rest } = params as Params;
  // Opened to edit one log: saving closes the form but keeps the param, so come back to the log list instead
  if (name === 'BehaviorLog' && rest.logId != null) {
    return { name, params: { behaviorId: rest.behaviorId, initialMode: 'details' } };
  }
  return { name, params: rest };
}

/**
 * The stack to reopen the app with, or undefined to start on the default screen. `canRestore` turns down screens
 * whose opening would do something again.
 */
export function getRestorableRoutes(
  saved: unknown,
  canRestore: (route: LastScreenRoute) => boolean = () => true,
): LastScreenRoute[] | undefined {
  if (!Array.isArray(saved)) return undefined;
  const routes = saved
    .filter((route): route is LastScreenRoute => typeof route?.name === 'string')
    .filter(route => !NEVER_RESTORED.has(route.name) && canRestore(route))
    .map(withoutOneShotParams);
  if (routes.length === 0 || (routes.length === 1 && routes[0].name === 'Home')) return undefined;
  const [root, ...above] = routes;
  return [root, ...above.slice(-MAX_RESTORED_ABOVE_ROOT)];
}

/** The path of a link into the app, or undefined for any other URL. */
export function getAppLinkPath(url: string | null | undefined, prefixes: readonly string[]): string | undefined {
  const prefix = prefixes.find(value => url?.startsWith(value));
  return prefix && url ? url.slice(prefix.length) || undefined : undefined;
}
