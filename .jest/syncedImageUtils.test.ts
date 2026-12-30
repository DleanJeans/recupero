import { splitStore } from '../src/utils/cloud-sync-records';
import { getClearedCacheName } from '../src/utils/icon-utils';
import {
  appIconImageId,
  appIconPackage,
  findImageNeeds,
  imageNeedsOf,
  photoName,
  syncedImageFor,
} from '../src/utils/synced-image-utils';

const APP_ICON = 'file:///data/user/0/com.dleanjeans.recupero/files/app-icons/com.whatsapp.png';

describe('synced icon pictures (REC-15)', () => {
  it('reads the package name from an installed app icon file', () => {
    expect(appIconPackage(APP_ICON)).toBe('com.whatsapp');
    expect(appIconPackage('https://example.com/app-icons/x.png')).toBeNull();
    expect(appIconPackage('file:///data/other/x.png')).toBeNull();
  });

  it('needs the app icon for an app icon value, cropped or not', () => {
    expect(imageNeedsOf(APP_ICON)).toEqual([{ id: 'app:com.whatsapp', kind: 'app', uri: APP_ICON }]);
    expect(imageNeedsOf(`${APP_ICON} crop:0.5,0.5,1.2`).map(n => n.id)).toEqual(['app:com.whatsapp']);
  });

  it('needs nothing for emoji or a plain image link (the browser loads links itself)', () => {
    expect(imageNeedsOf('🍜')).toEqual([]);
    expect(imageNeedsOf('https://example.com/pork.jpg')).toEqual([]);
  });

  it('finds every phone-only picture the stores use, once each', () => {
    const behaviors = JSON.stringify({
      state: {
        behaviors: [
          { id: 'b1', icon: APP_ICON, logs: [{ id: 'l1', note: 'https://not-an-icon' }] },
          { id: 'b2', icon: APP_ICON },
          { id: 'b3', icon: '💪' },
        ],
      },
      version: 8,
    });
    const needs = findImageNeeds([behaviors, null, 'not json']);
    expect(needs.map(n => n.id)).toEqual(['app:com.whatsapp']);
  });

  it('names a picture with its background replaced by its processed file', () => {
    const needs = findImageNeeds([JSON.stringify({ state: { icon: 'https://example.com/a.png' } })]);
    expect(needs).toEqual([]);
    const url = 'https://example.com/a.png';
    const cleared = imageNeedsOf(`${url} clear:30,ffffff`);
    expect(cleared.map(n => n.id)).toEqual([`clear:${getClearedCacheName(url, { tolerance: 30, fill: 'ffffff' })}`]);
  });

  it('looks up the synced copy for the web', () => {
    const images = [{ id: appIconImageId('com.whatsapp'), data: 'data:image/png;base64,AAA' }];
    expect(syncedImageFor(images, 'app:com.whatsapp')).toBe('data:image/png;base64,AAA');
    expect(syncedImageFor(images, 'app:com.youtube')).toBeNull();
  });

  it('syncs each picture as its own record', () => {
    const stored = JSON.stringify({
      state: {
        images: [
          { id: 'app:com.whatsapp', data: 'data:x' },
          { id: 'app:com.youtube', data: 'data:y' },
        ],
      },
      version: 1,
    });
    const ids = splitStore('recupero-synced-images', stored).map(r => r.id);
    expect(ids).toEqual([
      'recupero-synced-images/images/app:com.whatsapp',
      'recupero-synced-images/images/app:com.youtube',
      'recupero-synced-images',
    ]);
  });
});

describe('photos saved on a phone', () => {
  const PHOTO = 'file:///data/user/0/com.dleanjeans.recupero/files/photos/ab-12.jpg';

  it('asks for a copy of a chosen photo, cropped or not', () => {
    expect(imageNeedsOf(PHOTO)).toEqual([{ id: 'photo:ab-12.jpg', kind: 'photo', uri: PHOTO }]);
    expect(imageNeedsOf(`${PHOTO} crop:0.5,0.5,1.2`).map(n => n.id)).toEqual(['photo:ab-12.jpg']);
  });

  it('covers pictures the old chat pics gave to people', () => {
    expect(photoName('file:///data/files/person-pics/abc-1.jpg')).toBe('abc-1.jpg');
    expect(photoName('file:///data/files/icons/abc.png')).toBeNull();
  });
});
