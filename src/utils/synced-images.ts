import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import { useSyncedImagesStore } from '../store/synced-images-store';
import { getClearedUri } from './image-clear';
import {
  findImageNeeds,
  type ImageNeed,
  MAX_SYNCED_IMAGE_CHARS,
  type SyncedImage,
  unusedAppIcons,
} from './synced-image-utils';

async function readNeed(need: ImageNeed): Promise<string | null> {
  const uri = need.kind === 'app' ? need.uri : getClearedUri(need.url, need.clear);
  if (!uri) return null;
  try {
    const base64 = await new File(uri).base64();
    if (!base64 || base64.length > MAX_SYNCED_IMAGE_CHARS) return null;
    return `data:image/png;base64,${base64}`;
  } catch {
    return null;
  }
}

/**
 * On the phone, before a sync: keeps a copy of every phone-only icon picture the synced stores use (app icons,
 * pictures with their background replaced), so the web and iPhone can draw them. Copies no icon uses any more are
 * dropped, but an iPhone leaves app icons for the Android phone to drop, since it couldn't make them again.
 */
export async function collectSyncedImages(storedTexts: (string | null)[]): Promise<void> {
  if (Platform.OS === 'web') return;
  const needs = findImageNeeds(storedTexts);
  const current = useSyncedImagesStore.getState().images;
  const have = new Map(current.map(image => [image.id, image]));
  const next: SyncedImage[] = [];
  let changed = false;
  for (const need of needs) {
    const known = have.get(need.id);
    if (known) {
      next.push(known);
      continue;
    }
    const data = await readNeed(need);
    if (data) {
      next.push({ id: need.id, data });
      changed = true;
    }
  }
  if (Platform.OS !== 'android') next.push(...unusedAppIcons(current, needs));
  if (changed || next.length !== current.length) useSyncedImagesStore.getState().setImages(next);
}
