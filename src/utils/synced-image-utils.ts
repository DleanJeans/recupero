import { getClearedCacheName, type ImageClear, parseIcon } from './icon-utils';

/**
 * Some icons are pictures that exist only on the phone: an installed app's launcher icon (a file:// PNG) and an
 * image link whose background was replaced (a processed PNG). Cloud sync carries a copy of each as a data: URI, so
 * the web version and the iPhone can draw them too. This file works out which pictures an icon needs and how they
 * are named.
 */

/** The phone skips pictures bigger than this (base64 characters), to keep the cloud and the browser's storage small. */
export const MAX_SYNCED_IMAGE_CHARS = 300_000;

export interface SyncedImage {
  /** "app:<package name>" or "clear:<processed file name>" */
  id: string;
  /** data:image/png;base64,... */
  data: string;
}

/** A picture an icon needs, and where the phone finds it. */
export type ImageNeed =
  | { id: string; kind: 'app'; uri: string }
  | { id: string; kind: 'clear'; url: string; clear: ImageClear };

const APP_ICON_PATTERN = /^file:\/\/\S*\/app-icons\/([^/\s]+)\.png$/i;

/** Package name of an installed app's icon file (as saved by AppUsage.getAppIcon), or null. */
export function appIconPackage(uri: string): string | null {
  return APP_ICON_PATTERN.exec(uri.trim())?.[1] ?? null;
}

export const appIconImageId = (packageName: string) => `app:${packageName}`;
export const clearedImageId = (url: string, clear: ImageClear) => `clear:${getClearedCacheName(url, clear)}`;

/** The pictures one icon value needs synced, if any. */
export function imageNeedsOf(value: string): ImageNeed[] {
  const parsed = parseIcon(value);
  if (parsed.kind !== 'image') return [];
  const needs: ImageNeed[] = [];
  const pkg = appIconPackage(parsed.uri);
  if (pkg) needs.push({ id: appIconImageId(pkg), kind: 'app', uri: parsed.uri });
  if (parsed.clear)
    needs.push({ id: clearedImageId(parsed.uri, parsed.clear), kind: 'clear', url: parsed.uri, clear: parsed.clear });
  return needs;
}

function collectStrings(value: unknown, out: string[]): void {
  if (typeof value === 'string') {
    if (value.startsWith('file://') || value.startsWith('http')) out.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out);
  } else if (value && typeof value === 'object') {
    for (const item of Object.values(value)) collectStrings(item, out);
  }
}

/** Every picture the icons in these stores' saved text need, once each. */
export function findImageNeeds(storedTexts: (string | null)[]): ImageNeed[] {
  const byId = new Map<string, ImageNeed>();
  for (const text of storedTexts) {
    if (!text) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      continue;
    }
    const strings: string[] = [];
    collectStrings(parsed, strings);
    for (const value of strings)
      for (const need of imageNeedsOf(value)) if (!byId.has(need.id)) byId.set(need.id, need);
  }
  return [...byId.values()];
}

/** The synced copy to draw for a picture this device can't open (an Android phone's file), or null. */
export function syncedImageFor(images: SyncedImage[], id: string): string | null {
  return images.find(image => image.id === id)?.data ?? null;
}

/** The synced copy of an installed app's icon, from its Android file:// address. Null for any other address. */
export function syncedAppIconFor(images: SyncedImage[], uri: string): string | null {
  const pkg = appIconPackage(uri);
  return pkg ? syncedImageFor(images, appIconImageId(pkg)) : null;
}

/** App icon copies that no icon on this device uses. Only an Android phone can read an app's icon again. */
export function unusedAppIcons(images: SyncedImage[], needs: ImageNeed[]): SyncedImage[] {
  const needed = new Set(needs.map(need => need.id));
  return images.filter(image => image.id.startsWith(appIconImageId('')) && !needed.has(image.id));
}
