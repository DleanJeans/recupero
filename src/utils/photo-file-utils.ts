const IMAGE_EXTENSION = /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/i;

/** True when a file name or uri ends like a picture. */
export function isImageFile(uri: string): boolean {
  return IMAGE_EXTENSION.test(uri);
}

/** Extension (lower case, with the dot) for a saved photo; ".jpg" when the name doesn't say. */
export function getPhotoExtension(name: string): string {
  return IMAGE_EXTENSION.exec(name)?.[0].toLowerCase() ?? '.jpg';
}
