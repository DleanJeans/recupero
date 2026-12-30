import { getStateFromPath, type LinkingOptions } from '@react-navigation/native';
import { useEffect, useMemo, useState } from 'react';
import { Linking, Platform } from 'react-native';

import { useCravingsStore } from '../store/cravings-store';
import type { RootStackParamList } from '../types/navigation';
import { loadLastScreen, markLastScreenRestored } from '../utils/last-screen-storage';
import { getAppLinkPath, getRestorableRoutes, type LastScreenRoute } from '../utils/last-screen-utils';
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

/**
 * The navigation stack to start with: the one the app was last closed or reloaded on. `ready` is false until it
 * is known, and the navigator must not mount before that.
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
    if (tabState) return;
    openedByLink(linking)
      .then(async linked => setSaved({ routes: linked ? undefined : await loadLastScreen() }))
      .catch(() => setSaved({ routes: undefined }));
  }, [linking, tabState]);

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
