import { useEffect, useRef, useState } from 'react';
import { useSyncedImagesStore } from '../store/synced-images-store';
import type { ImageClear } from '../utils/icon-utils';
import { clearImageBackground, getClearedUri } from '../utils/image-clear';

const SETTLE_MS = 150;

/**
 * The picture to show once its background has been replaced. Until the processed copy exists (or if it can't be
 * made) this is the original, and while a setting is being changed it keeps showing the last result instead of
 * flickering back.
 */
export function useClearedImage(
  url: string | null,
  sourceUri: string | null,
  clear: ImageClear | undefined,
  /** Told whether the picture could be edited, each time a setting is tried */
  onResult?: (ok: boolean) => void,
) {
  const key = clear ? `${Math.round(clear.tolerance)},${clear.fill ?? 'none'}` : '';
  const [uri, setUri] = useState<string | null>(() =>
    url && clear ? (getClearedUri(url, clear) ?? sourceUri) : sourceUri,
  );

  const report = useRef(onResult);
  report.current = onResult;
  // The settings last processed, to tell a slider drag from a picture showing for the first time
  const tried = useRef<string | null>(null);

  // On the web the processed picture is a synced copy from the phone, which can arrive later
  const synced = useSyncedImagesStore(s => s.images);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for `clear`; `synced` changes the answer
  useEffect(() => {
    if (!url || !sourceUri || !clear) {
      report.current?.(true);
      setUri(sourceUri);
      return;
    }
    const cached = getClearedUri(url, clear);
    if (cached) {
      report.current?.(true);
      setUri(cached);
      return;
    }
    let active = true;
    // While a slider is dragged, only the setting it rests on is worked out, not every step on the way
    const changing = tried.current !== null && tried.current !== key;
    const timer = setTimeout(
      () => {
        tried.current = key;
        clearImageBackground(url, sourceUri, clear).then(done => {
          if (!active) return;
          report.current?.(done != null);
          setUri(done ?? sourceUri);
        });
      },
      changing ? SETTLE_MS : 0,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [url, sourceUri, key, synced]);

  return uri;
}
