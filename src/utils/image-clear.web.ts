import { useSyncedImagesStore } from '../store/synced-images-store';
import type { ImageClear } from './icon-utils';
import { getClearedCacheName } from './icon-utils';
import { CLEAR_BACKGROUND_SOURCE } from './image-clear-script';
import { clearedImageId, syncedImageFor } from './synced-image-utils';

/**
 * Web: the picture's background is replaced right in the browser with a canvas, using the same pixel code as the
 * phone. A copy cloud sync brought from the phone is used first. A picture the browser can't read pixels of (the host
 * sends no CORS headers) keeps its original look.
 */
const MAX_SIDE = 768;
/** Finished pictures, newest last: only the most recent are kept, so dragging a slider doesn't pile them up */
const ready = new Map<string, string>();
const MAX_READY = 40;
const inFlight = new Map<string, Promise<string | null>>();
/** When each picture last failed. It's tried again after a while, so one network hiccup doesn't stick */
const failed = new Map<string, number>();
export const RETRY_AFTER_MS = 5000;
type ClearFn = (data: Uint8ClampedArray, w: number, h: number, tolerance: number, fill: number[] | null) => void;
let clearFn: ClearFn | null = null;

function getClearFn(): ClearFn {
  if (!clearFn) clearFn = new Function(`${CLEAR_BACKGROUND_SOURCE}; return clearBackground;`)() as ClearFn;
  return clearFn;
}

function loadImage(src: string, anonymous: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    if (anonymous) image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('decode'));
    image.src = src;
  });
}

async function loadReadable(src: string): Promise<{ image: HTMLImageElement; revoke?: string }> {
  try {
    return { image: await loadImage(src, true) };
  } catch {
    // Fall back to fetching the bytes (works for same-origin or CORS-enabled hosts)
    // `reload`: a copy the browser cached from showing the picture has no CORS headers, so ask again
    const blobUrl = URL.createObjectURL(await (await fetch(src, { cache: 'reload' })).blob());
    return { image: await loadImage(blobUrl, false), revoke: blobUrl };
  }
}

function hexToRgb(hex: string): number[] {
  return [0, 2, 4].map(i => Number.parseInt(hex.slice(i, i + 2), 16));
}

async function process(sourceUri: string, clear: ImageClear): Promise<string | null> {
  const { image, revoke } = await loadReadable(sourceUri);
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const w = Math.max(1, Math.round(image.naturalWidth * scale));
    const h = Math.max(1, Math.round(image.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.drawImage(image, 0, 0, w, h);
    const pixels = context.getImageData(0, 0, w, h);
    getClearFn()(pixels.data, w, h, clear.tolerance, clear.fill ? hexToRgb(clear.fill) : null);
    context.putImageData(pixels, 0, 0);
    // A data address, not a blob one: dropping it from `ready` frees it, with nothing to revoke under a picture
    return canvas.toDataURL('image/png');
  } finally {
    if (revoke) URL.revokeObjectURL(revoke);
  }
}

export const CLEAR_TIMEOUT_MS = 20000;

export interface ClearJob {
  id: number;
  base64: string;
  tolerance: number;
  fill: [number, number, number] | null;
  resolve: (png: string | null) => void;
}

/** The web never copies photos: it only draws what the phone synced. */
export function shrinkImage(_base64: string, _maxSide: number): Promise<string | null> {
  return Promise.resolve(null);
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
  return (
    syncedImageFor(useSyncedImagesStore.getState().images, clearedImageId(url, clear)) ??
    ready.get(getClearedCacheName(url, clear)) ??
    null
  );
}

/** The browser couldn't edit this picture a moment ago (most often its website doesn't allow it) */
export function didClearFail(url: string, clear: ImageClear): boolean {
  const at = failed.get(getClearedCacheName(url, clear));
  return at !== undefined && Date.now() - at < RETRY_AFTER_MS;
}

export function clearImageBackground(url: string, sourceUri: string, clear: ImageClear): Promise<string | null> {
  const cached = getClearedUri(url, clear);
  if (cached) return Promise.resolve(cached);
  const key = getClearedCacheName(url, clear);
  if (didClearFail(url, clear) || sourceUri.startsWith('file://')) return Promise.resolve(null);
  const pending = inFlight.get(key);
  if (pending) return pending;
  const work = process(sourceUri, clear)
    .then(uri => {
      if (uri) {
        failed.delete(key);
        ready.set(key, uri);
        const oldest = ready.keys().next().value;
        if (ready.size > MAX_READY && oldest !== undefined) ready.delete(oldest);
      } else failed.set(key, Date.now());
      return uri;
    })
    .catch(() => {
      failed.set(key, Date.now());
      return null;
    })
    .finally(() => inFlight.delete(key));
  inFlight.set(key, work);
  return work;
}
