import { getStateFromPath, type LinkingOptions } from '@react-navigation/native';
import { useEffect, useMemo, useState } from 'react';
import { Linking, Platform } from 'react-native';

import { useCravingsStore } from '../store/cravings-store';
import { useSettingsStore } from '../store/settings-store';
import type { RootStackParamList } from '../types/navigation';
import { loadLastScreen, markLastScreenRestored } from '../utils/last-screen-storage';
import { getAppLinkPath, getRestorableRoutes, type LastScreenRoute } from '../utils/last-screen-utils';
import { getStartRoutes, reopensScreens } from '../utils/start-screen-utils';
import { isRestartForUpdate } from '../utils/update-utils';
import { loadWebNavState } from '../utils/web-nav-state-utils';

/** How long a restored screen has to stay up before it counts as safe to restore again. */
const SETTLE_MS = 2000;

/** Opening Ride it out starts a craving when there is none to resume, so only come back to an unfinished one. */
function canRestore({ name, params }: LastScreenRoute): boolean {
  if (name !== 'RideItOut') return true;
  const { behaviorId } = (params ?? {}) as { behaviorId?: string };
  return useCravingsStore.getState().cravings.some(c => c.behaviorId === behaviorId && c.outcome == null);
}

/** Whether something asked for a particular screen: a web address, or a link that opened the app. */
async function openedByLink(linking: LinkingOptions<RootStackParamList>): Promise<boolean> {
  if (Platform.OS === 'web') return window.location.pathname !== '/' || window.location.search !== '';
  // The link that opened the app is given again after a restart for an update
  if (await isRestartForUpdate()) return false;
  const path = getAppLinkPath(await Linking.getInitialURL(), linking.prefixes);
  return path != null && getStateFromPath(path, linking.config) != null;
}

/** The saved or chosen stack to open on. A restart for an update is a reload, so it returns to where it was. */
async function loadStartingScreen(linking: LinkingOptions<RootStackParamList>): Promise<unknown> {
  if (await openedByLink(linking)) return undefined;
  if (!reopensScreens(Platform.OS)) {
    const start = getStartRoutes(useSettingsStore.getState().startScreen);
    return start?.some(route => route.name === 'PatchNotes') ? undefined : start && loadLastScreen(start);
  }
  const chosen = (await isRestartForUpdate()) ? undefined : getStartRoutes(useSettingsStore.getState().startScreen);
  return loadLastScreen(chosen);
}

/**
 * The navigation stack to start with: the chosen start-up screen, or the one the app was last closed on. A web
 * reload keeps the screen it was on. `ready` is false until it is known, and the navigator must not mount before that.
 */
export function useRestoredNavState(linking: LinkingOptions<RootStackParamList>, storesReady: boolean) {
  // Web: a reload rebuilds the stack from the URL alone, so this tab's saved stack comes first
  const [tabState] = useState(() =>
    Platform.OS === 'web' && typeof window !== 'undefined'
      ? loadWebNavState(window.location.pathname + window.location.search)
      : undefined,
  );
  const [saved, setSaved] = useState<{ routes: unknown }>();

  useEffect(() => {
    // The start-up screen is a saved setting, so the stores have to be loaded first
    if (tabState || !storesReady) return;
    loadStartingScreen(linking)
      .then(routes => setSaved({ routes }))
      .catch(() => setSaved({ routes: undefined }));
  }, [linking, tabState, storesReady]);

  const restored = useMemo(() => {
    if (!saved || !storesReady) return undefined;
    const routes = getRestorableRoutes(saved.routes, canRestore);
    return routes && { routes, index: routes.length - 1 };
  }, [saved, storesReady]);

  useEffect(() => {
    if (!saved || !storesReady) return;
    const timer = setTimeout(markLastScreenRestored, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [saved, storesReady]);

  return { ready: tabState != null || saved != null, initialState: tabState ?? restored };
}
