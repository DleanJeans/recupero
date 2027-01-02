import * as Updates from 'expo-updates';
import { useState } from 'react';
import { Platform } from 'react-native';
import { useSettingsStore } from '../store/settings-store';
import { stepAfterDownload } from '../utils/update-flow-utils';
import { reloadIntoUpdate } from '../utils/update-utils';
import { fetchDeployedWebBuildId, isNewWebBuild, RUNNING_WEB_BUILD_ID } from '../utils/web-update-utils';

export type UpdateStatus = 'idle' | 'checking' | 'downloading' | 'ready' | 'restarting' | 'upToDate' | 'error';

const BUSY: UpdateStatus[] = ['checking', 'downloading', 'restarting'];

/**
 * Checks the update server and downloads a new OTA update if there is one. With "Reload when an update is found" off
 * it stops there (a second tap restarts now); otherwise it restarts straight into it.
 * Shared by the Settings button and the sidebar's All screens panel.
 */
export function useCheckUpdate() {
  const { isUpdatePending } = Updates.useUpdates();
  const [status, setStatus] = useState<UpdateStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Dev-client sessions served by Metro have nothing to fetch.
  // expo-updates does nothing on web, so the web build compares its own build id with the deployed one instead.
  const isWeb = Platform.OS === 'web';
  const unavailable = isWeb ? !RUNNING_WEB_BUILD_ID : !Updates.isEnabled || __DEV__;
  const busy = BUSY.includes(status);
  const applyOnNextLaunch = useSettingsStore(state => state.applyUpdatesOnNextLaunch);
  // Web has no pending-update flag, so 'ready' remembers that a newer build was found.
  const isReady = isUpdatePending || status === 'ready';

  const run = async () => {
    setErrorMessage(null);
    try {
      if (isWeb) {
        if (!isReady) {
          setStatus('checking');
          const deployed = await fetchDeployedWebBuildId();
          if (!isNewWebBuild(RUNNING_WEB_BUILD_ID, deployed)) {
            setStatus('upToDate');
            return;
          }
          const step = stepAfterDownload(applyOnNextLaunch);
          setStatus(step);
          if (step === 'ready') return;
        }
        setStatus('restarting');
        window.location.reload();
        return;
      }
      // Test branch only (REC-197): no update server in the simulator, so restart straight away
      if (!isReady && process.env.EXPO_PUBLIC_REPRO !== '1') {
        setStatus('checking');
        const result = await Updates.checkForUpdateAsync();
        if (!result.isAvailable) {
          setStatus('upToDate');
          return;
        }
        setStatus('downloading');
        const fetched = await Updates.fetchUpdateAsync();
        // The server can roll back or the update can be identical to what's running.
        if (!fetched.isNew && !fetched.isRollBackToEmbedded) {
          setStatus('upToDate');
          return;
        }
        if (stepAfterDownload(applyOnNextLaunch) === 'ready') {
          setStatus('ready');
          return;
        }
      }
      setStatus('restarting');
      await reloadIntoUpdate();
    } catch (error) {
      setStatus('error');
      setErrorMessage(error instanceof Error ? error.message : String(error));
    }
  };

  return { status, errorMessage, isReady, unavailable, busy, run };
}
