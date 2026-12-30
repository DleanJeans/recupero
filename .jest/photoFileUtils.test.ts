import { getPhotoExtension, isImageFile } from '../src/utils/photo-file-utils';

describe('isImageFile', () => {
  it('tells a shared picture from a backup', () => {
    expect(isImageFile('file:///data/cache/shared-1.JPG')).toBe(true);
    expect(isImageFile('file:///data/cache/shared-1.webp')).toBe(true);
    expect(isImageFile('file:///data/cache/dev-handoff-incoming.json')).toBe(false);
  });
});

describe('getPhotoExtension', () => {
  it('keeps the picture type', () => {
    expect(getPhotoExtension('IMG 1.PNG')).toBe('.png');
  });

  it('falls back to jpg', () => {
    expect(getPhotoExtension('content://media/123')).toBe('.jpg');
  });
});
