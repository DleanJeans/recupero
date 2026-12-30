import { useAppLauncherIcon } from '../src/hooks/use-app-launcher-icon';
import { useSyncedImagesStore } from '../src/store/synced-images-store';
import { cacheIconImage, getCachedIconUri } from '../src/utils/icon-image-cache';
import { clearImageBackground, takeClearJob } from '../src/utils/image-clear';
import type { SyncedImage } from '../src/utils/synced-image-utils';
import { collectSyncedImages } from '../src/utils/synced-images';

const platform = vi.hoisted(() => ({ OS: 'ios' }));
const written = vi.hoisted(() => [] as string[]);
vi.mock('react-native', () => ({ Platform: platform }));
vi.mock('react', () => ({ useState: (start: () => unknown) => [start(), () => {}], useEffect: () => {} }));
vi.mock('../modules/app-usage', () => ({ AppUsage: null }));
vi.mock('expo-file-system', () => ({
  Paths: { document: 'file:///documents' },
  Directory: class {
    exists = true;
  },
  // An iPhone: none of the Android phone's files are here
  File: class {
    exists = false;
    uri = 'file:///documents/icons/done.png';
    base64 = () => Promise.reject(new Error('no such file'));
    write = (png: string) => written.push(png);
  },
}));
vi.mock('../src/store/synced-images-store', () => {
  let state: { images: unknown[]; setImages: (images: unknown[]) => void };
  const setImages = (images: unknown[]) => {
    state = { ...state, images };
  };
  state = { images: [], setImages };
  const store = (select: (s: typeof state) => unknown) => select(state);
  return { useSyncedImagesStore: Object.assign(store, { getState: () => state }) };
});

const APP_ICON = 'file:///data/user/0/com.dleanjeans.recupero/files/app-icons/com.whatsapp.png';
const WHATSAPP: SyncedImage = { id: 'app:com.whatsapp', data: 'data:image/png;base64,AAA' };
const YOUTUBE: SyncedImage = { id: 'app:com.youtube', data: 'data:image/png;base64,BBB' };
const images = () => useSyncedImagesStore.getState().images;
const usesWhatsApp = JSON.stringify({ id: 'b1', icon: { uri: APP_ICON } });

describe("an Android app's icon on the phones (REC-128)", () => {
  beforeEach(() => {
    platform.OS = 'ios';
    useSyncedImagesStore.getState().setImages([]);
  });

  it('draws the synced copy on iPhone, and nothing until it arrives', async () => {
    expect(getCachedIconUri(APP_ICON)).toBeNull();
    expect(await cacheIconImage(APP_ICON)).toBeNull();
    useSyncedImagesStore.getState().setImages([WHATSAPP]);
    expect(getCachedIconUri(APP_ICON)).toBe(WHATSAPP.data);
    expect(await cacheIconImage(APP_ICON)).toBe(WHATSAPP.data);
  });

  it("keeps drawing the phone's own file on Android", async () => {
    platform.OS = 'android';
    useSyncedImagesStore.getState().setImages([WHATSAPP]);
    expect(getCachedIconUri(APP_ICON)).toBe(APP_ICON);
    expect(await cacheIconImage(APP_ICON)).toBe(APP_ICON);
  });

  it('leaves other files on the iPhone as they are', () => {
    expect(getCachedIconUri('file:///documents/photo.png')).toBe('file:///documents/photo.png');
  });

  it("shows the app's synced icon on an iPhone's timer pill", () => {
    useSyncedImagesStore.getState().setImages([WHATSAPP]);
    expect(useAppLauncherIcon('com.whatsapp')).toBe(WHATSAPP.data);
    expect(useAppLauncherIcon('com.youtube')).toBeUndefined();
  });

  it('replaces the background of an app icon from its synced copy', async () => {
    const work = clearImageBackground(APP_ICON, WHATSAPP.data, { tolerance: 20 });
    const job = takeClearJob();
    expect(job?.base64).toBe('AAA');
    job?.resolve('CCC');
    expect(await work).toBe('file:///documents/icons/done.png');
    expect(written).toEqual(['CCC']);
  });

  it("doesn't drop app icon copies on iPhone, which can't make them again", async () => {
    useSyncedImagesStore.getState().setImages([WHATSAPP, YOUTUBE]);
    await collectSyncedImages([usesWhatsApp]);
    expect(images()).toEqual([WHATSAPP, YOUTUBE]);
  });

  it('drops copies no icon uses on Android', async () => {
    platform.OS = 'android';
    useSyncedImagesStore.getState().setImages([WHATSAPP, YOUTUBE]);
    await collectSyncedImages([usesWhatsApp]);
    expect(images()).toEqual([WHATSAPP]);
  });

  it("draws a photo's synced copy where its file isn't", () => {
    const photo = 'file:///data/user/0/com.dleanjeans.recupero/files/photos/ab-12.jpg';
    platform.OS = 'android';
    expect(getCachedIconUri(photo)).toBeNull();
    useSyncedImagesStore.getState().setImages([{ id: 'photo:ab-12.jpg', data: 'data:image/webp;base64,CCC' }]);
    expect(getCachedIconUri(photo)).toBe('data:image/webp;base64,CCC');
  });
});
