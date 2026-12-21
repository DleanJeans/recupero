import * as Updates from 'expo-updates';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { reloadIntoUpdate } from '../utils/update-utils';
import { fetchDeployedWebBuildId, isNewWebBuild, RUNNING_WEB_BUILD_ID } from '../utils/web-update-utils';

/** Don't ask the update server more than once in this window when the app keeps coming back to the foreground. */
const FOREGROUND_CHECK_INTERVAL_MS = 10 * 60 * 1000;

/**
 * Whether a new version is ready to apply, checking again whenever the app returns to the foreground.
 * Mobile downloads the OTA update; the web build compares its own build id with the deployed one.
 */
export function useUpdateReady() {
  const { isUpdatePending } = Updates.useUpdates();
  const [isWebUpdateReady, setIsWebUpdateReady] = useState(false);
  const [isReloading, setIsReloading] = useState(false);
  const lastCheckRef = useRef(Date.now());
  const isWeb = Platform.OS === 'web';

  useEffect(() => {
    // Disabled in dev-client sessions served by Metro, where there is nothing to fetch.
    if (isWeb ? !RUNNING_WEB_BUILD_ID : !Updates.isEnabled || __DEV__) return;
    const subscription = AppState.addEventListener('change', async state => {
      if (state !== 'active' || Date.now() - lastCheckRef.current < FOREGROUND_CHECK_INTERVAL_MS) return;
      lastCheckRef.current = Date.now();
      try {
        if (isWeb) {
          setIsWebUpdateReady(isNewWebBuild(RUNNING_WEB_BUILD_ID, await fetchDeployedWebBuildId()));
          return;
        }
        const result = await Updates.checkForUpdateAsync();
        if (result.isAvailable) await Updates.fetchUpdateAsync();
      } catch {
        // Offline or the server is unreachable: try again on a later foreground.
      }
    });
    return () => subscription.remove();
  }, [isWeb]);

  const reload = async () => {
    setIsReloading(true);
    try {
      if (isWeb) {
        window.location.reload();
        return;
      }
      await reloadIntoUpdate();
    } catch {
      setIsReloading(false);
    }
  };

  return { isReady: isWeb ? isWebUpdateReady : isUpdatePending, isReloading, reload };
}
