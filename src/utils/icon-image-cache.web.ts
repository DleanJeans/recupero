import { useSyncedImagesStore } from '../store/synced-images-store';
import { appIconImageId, appIconPackage, syncedImageFor } from './synced-image-utils';

/**
 * Web: the browser loads and caches image links itself, so they are drawn straight from their URL. A phone file
 * (an installed app's icon) can't be opened here, so its synced copy is drawn instead once cloud sync brings it.
 */
function resolve(url: string): string | null {
  if (!url.startsWith('file://')) return url;
  const pkg = appIconPackage(url);
  return pkg ? syncedImageFor(useSyncedImagesStore.getState().images, appIconImageId(pkg)) : null;
}

export function getCachedIconUri(url: string): string | null {
  return resolve(url);
}

/** A phone file without a synced copy (yet) shows as an empty tile rather than a broken picture. */
export function hasIconFailed(_url: string): boolean {
  return false;
}

export function cacheIconImage(url: string): Promise<string | null> {
  return Promise.resolve(resolve(url));
}
