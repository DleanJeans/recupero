import { useSyncedImagesStore } from '../store/synced-images-store';
import type { ImageClear } from './icon-utils';
import { clearedImageId, syncedImageFor } from './synced-image-utils';

/**
 * Web: replacing a picture's background is done on the phone (in a hidden WebView). Here the result is the copy cloud
 * sync brought from the phone; until it arrives the original picture shows.
 */
export const CLEAR_TIMEOUT_MS = 20000;

export interface ClearJob {
  id: number;
  base64: string;
  tolerance: number;
  fill: [number, number, number] | null;
  resolve: (png: string | null) => void;
}

export function subscribeClearJobs(_listener: () => void): () => void {
  return () => {};
}

export function hasClearJobs(): boolean {
  return false;
}

export function takeClearJob(): ClearJob | undefined {
  return undefined;
}

export function getClearedUri(url: string, clear: ImageClear): string | null {
  return syncedImageFor(useSyncedImagesStore.getState().images, clearedImageId(url, clear));
}

export function clearImageBackground(url: string, _sourceUri: string, clear: ImageClear): Promise<string | null> {
  return Promise.resolve(getClearedUri(url, clear));
}
