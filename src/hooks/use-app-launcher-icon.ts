import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { AppUsage } from '../../modules/app-usage';
import { useSyncedImagesStore } from '../store/synced-images-store';
import { appIconImageId, syncedImageFor } from '../utils/synced-image-utils';

const cache = new Map<string, string | null>();

/** Uri of an app's launcher icon (its file or synced copy), or undefined while loading, unknown, or in older builds. */
export function useAppLauncherIcon(packageName: string | undefined): string | undefined {
  // The web and the iPhone can't read installed apps; they draw the copy cloud sync brought from the Android phone
  const synced = useSyncedImagesStore(s =>
    Platform.OS !== 'android' && packageName ? syncedImageFor(s.images, appIconImageId(packageName)) : null,
  );
  const [uri, setUri] = useState<string | undefined>(() =>
    packageName ? (cache.get(packageName) ?? undefined) : undefined,
  );
  useEffect(() => {
    if (!packageName) {
      setUri(undefined);
      return;
    }
    if (cache.has(packageName)) {
      setUri(cache.get(packageName) ?? undefined);
      return;
    }
    let cancelled = false;
    AppUsage?.getAppIcon?.(packageName)
      .catch(() => null)
      .then(result => {
        cache.set(packageName, result ?? null);
        if (!cancelled) setUri(result ?? undefined);
      });
    return () => {
      cancelled = true;
    };
  }, [packageName]);
  return uri ?? synced ?? undefined;
}
