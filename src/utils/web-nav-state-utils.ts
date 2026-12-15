import { getPathFromState, type NavigationState, type PartialState } from '@react-navigation/native';

import { isSameNavPath } from './nav-path-utils';

const STORAGE_KEY = 'recupero.web-nav-state';

type AnyState = NavigationState | PartialState<NavigationState>;

/** Remembers the navigation stack for this browser tab so a reload keeps Back working. */
export function saveWebNavState(state: AnyState | undefined, config: Parameters<typeof getPathFromState>[1]): void {
  if (!state || typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ path: getPathFromState(state, config), state }));
  } catch {
    // Storage full or blocked: Back just won't survive a reload
  }
}

/** The saved stack, only when it matches the URL being loaded. */
export function loadWebNavState(currentPath: string): AnyState | undefined {
  if (typeof sessionStorage === 'undefined') return undefined;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return undefined;
    const saved = JSON.parse(raw) as { path?: string; state?: AnyState };
    if (typeof saved.path !== 'string' || !saved.state) return undefined;
    return isSameNavPath(saved.path, currentPath) ? saved.state : undefined;
  } catch {
    return undefined;
  }
}
