import { useSyncedAppsStore } from '../store/synced-apps-store';
import { useSyncedImagesStore } from '../store/synced-images-store';
import { appIconImageId } from './synced-image-utils';

/**
 * An Android app's icon picked where apps can't be read (web, iPhone): the value to save, which is the phone's file
 * address. Its picture comes from the synced copies, so the app's copy is put there too. Undefined for unknown apps.
 */
export function takeSyncedAppIcon(packageName: string): string | undefined {
  const app = useSyncedAppsStore.getState().apps.find(item => item.id === packageName);
  if (!app) return undefined;
  const images = useSyncedImagesStore.getState().images;
  const id = appIconImageId(app.id);
  if (!images.some(image => image.id === id))
    useSyncedImagesStore.getState().setImages([...images, { id, data: app.icon }]);
  return app.iconUri;
}
