// Registers the web version's service worker (public/sw.js), which keeps a copy of the app's files so the
// web app opens without internet (REC-46). Deployed builds only: a local `expo start` has no build id, and
// a worker there would serve stale files while developing.
import { RUNNING_WEB_BUILD_ID } from './web-update-utils';

/** The worker's address for a build. A new build id makes the browser install a new worker for it. */
export function serviceWorkerUrl(buildId: string): string {
  return `/sw.js?build=${encodeURIComponent(buildId)}`;
}

/** Same-site files the page already loaded (before the worker took over), for the worker to keep */
export function sameOriginResourceUrls(entries: readonly { name: string }[], origin: string): string[] {
  const urls = new Set<string>();
  for (const { name } of entries) {
    try {
      const url = new URL(name);
      if (url.origin === origin) urls.add(url.href);
    } catch {
      // Not a URL
    }
  }
  return [...urls];
}

/** Starts keeping the app's files for offline use. Does nothing outside a deployed web build. */
export function registerOfflineCache(buildId: string = RUNNING_WEB_BUILD_ID): void {
  if (!buildId || typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (!('serviceWorker' in navigator)) return;
  const register = async () => {
    try {
      const registration = await navigator.serviceWorker.register(serviceWorkerUrl(buildId), { scope: '/' });
      await navigator.serviceWorker.ready;
      const worker = registration.active ?? navigator.serviceWorker.controller;
      const entries = typeof performance !== 'undefined' ? performance.getEntriesByType('resource') : [];
      worker?.postMessage({ type: 'keep-files', urls: sameOriginResourceUrls(entries, window.location.origin) });
    } catch (e) {
      console.warn('Offline copy of the web app is unavailable', e);
    }
  };
  if (document.readyState === 'complete') void register();
  else window.addEventListener('load', () => void register(), { once: true });
}
