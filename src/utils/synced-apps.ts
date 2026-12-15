import * as Application from 'expo-application';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import { AppUsage } from '../../modules/app-usage';
import { useSyncedAppsStore } from '../store/synced-apps-store';
import {
  appsNeedingIcons,
  type LauncherApp,
  MAX_APP_ICON_CHARS,
  mergeSyncedApps,
  type SyncedApp,
} from './synced-apps-utils';

async function readApp(app: LauncherApp): Promise<SyncedApp | null> {
  try {
    const uri = await AppUsage?.getAppIcon?.(app.packageName);
    if (!uri) return null;
    const base64 = await new File(uri).base64();
    if (!base64 || base64.length > MAX_APP_ICON_CHARS) return null;
    return { id: app.packageName, label: app.label, iconUri: uri, icon: `data:image/png;base64,${base64}` };
  } catch {
    return null;
  }
}

/** On the phone, before a sync: keeps the launcher app list (with icon copies) in the synced apps store for the web. */
export async function collectSyncedApps(): Promise<void> {
  if (Platform.OS === 'web' || !AppUsage?.getLaunchableApps) return;
  const listed = await AppUsage.getLaunchableApps();
  // The native list leaves this app out, so add Recupero itself
  const own = Application.applicationId ? [{ packageName: Application.applicationId, label: 'Recupero' }] : [];
  const launchable = [...own, ...listed];
  const known = useSyncedAppsStore.getState().apps;
  const fresh: SyncedApp[] = [];
  for (const app of appsNeedingIcons(launchable, known)) {
    const read = await readApp(app);
    if (read) fresh.push(read);
  }
  const next = mergeSyncedApps(launchable, known, fresh);
  if (fresh.length > 0 || next.length !== known.length) useSyncedAppsStore.getState().setApps(next);
}
