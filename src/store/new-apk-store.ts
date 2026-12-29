import * as Application from 'expo-application';
import * as Updates from 'expo-updates';
import { Platform } from 'react-native';
import { create } from 'zustand';
import {
  type ApkRelease,
  fetchLatestApkRelease,
  isNewerThanInstall,
  releasePrefixForChannel,
} from '../utils/new-apk-utils';

/** GitHub limits how often it can be asked, and the badges ask every time they show up. */
const CHECK_INTERVAL_MS = 10 * 60 * 1000;
let lastCheckedAt = 0;

interface NewApkStore {
  /** A newer APK than the installed one, else null. */
  release: ApkRelease | null;
  /** `force` asks GitHub even if it was asked a moment ago. */
  check: (force?: boolean) => Promise<void>;
}

export const useNewApkStore = create<NewApkStore>()(set => ({
  release: null,
  check: async (force = false) => {
    // The iPhone version gets the same update channel, but can't install an APK
    if (Platform.OS !== 'android' || __DEV__) return;
    const prefix = releasePrefixForChannel(Updates.channel);
    if (!prefix || (!force && Date.now() - lastCheckedAt < CHECK_INTERVAL_MS)) return;
    lastCheckedAt = Date.now();
    try {
      const installedAt = await Application.getLastUpdateTimeAsync();
      const latest = await fetchLatestApkRelease(prefix);
      if (latest) set({ release: isNewerThanInstall(latest, installedAt) ? latest : null });
    } catch {
      // Offline: ask again the next time
      lastCheckedAt = 0;
    }
  },
}));
