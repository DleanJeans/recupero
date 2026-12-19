// Service worker for the web version (REC-46): keeps a copy of the app's files so the web app opens
// without internet. The data itself already lives in IndexedDB (src/web/web-async-storage.ts).
//
// src/utils/web-offline.ts registers it as /sw.js?build=<build id> on deployed builds only. A new deploy
// has a new build id, so the browser installs a new worker for it, which keeps the new build's files.
//
// - Pages: from the network first, so an online visit always gets the newest build. Without an answer in
//   PAGE_TIMEOUT_MS (offline, or a very slow network) the kept copy opens instead.
// - Files with a hash in their path (/_expo/static, /assets): from the copy first, since they never change.
// - /build-id.json (Settings > Check for updates), this file, the extension zips, and other sites: never
//   kept, so updates and Firebase always see the real network.
//
// This file is plain JavaScript (copied as is by `expo export`). Its helpers are also loaded by the unit
// tests (.jest/offlineServiceWorker.test.ts), so the browser-only part runs only inside a service worker.

const CACHE_PREFIX = 'recupero-offline-';
const PAGE_TIMEOUT_MS = 3000;
const NEVER_KEPT = ['/build-id.json', '/sw.js'];
const NEVER_KEPT_PREFIXES = ['/extension/'];
const HASHED_PREFIXES = ['/_expo/static/', '/assets/'];

/** The cache that holds one build's files */
function cacheNameFor(build) {
  return CACHE_PREFIX + (build || 'dev');
}

/** The build a cache belongs to, or null when the cache isn't one of ours */
function buildOfCache(name) {
  return name.startsWith(CACHE_PREFIX) ? name.slice(CACHE_PREFIX.length) : null;
}

/** Our caches to delete: every build but the ones kept */
function cachesToDelete(names, keepBuilds) {
  return names.filter(name => {
    const build = buildOfCache(name);
    return build !== null && !keepBuilds.includes(build);
  });
}

/** The build id in a worker script URL (/sw.js?build=abc), or '' */
function buildFromScriptUrl(scriptUrl) {
  try {
    return new URL(scriptUrl).searchParams.get('build') || '';
  } catch {
    return '';
  }
}

/**
 * How to answer a request: 'page' (network first, kept copy offline), 'hashed' (kept copy first),
 * 'other' (network first, kept copy offline) or 'skip' (leave it to the browser, never kept)
 */
function routeFor({ url, method, mode, origin, hasRange }) {
  if (method !== 'GET' || hasRange) return 'skip';
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return 'skip';
  }
  if (parsed.origin !== origin) return 'skip';
  const path = parsed.pathname;
  if (NEVER_KEPT.includes(path) || NEVER_KEPT_PREFIXES.some(prefix => path.startsWith(prefix))) return 'skip';
  if (mode === 'navigate') return 'page';
  if (HASHED_PREFIXES.some(prefix => path.startsWith(prefix))) return 'hashed';
  return 'other';
}

/** The same-site files a page loads (scripts, styles, icons) named in its HTML, as absolute URLs */
function filesInHtml(html, origin) {
  const files = new Set();
  const attribute = /\b(?:src|href)\s*=\s*["']([^"'#]+)["']/gi;
  for (let match = attribute.exec(html); match; match = attribute.exec(html)) {
    try {
      const url = new URL(match[1], `${origin}/`);
      if (url.origin === origin && routeFor({ url: url.href, method: 'GET', origin }) !== 'skip') files.add(url.href);
    } catch {
      // Not a URL
    }
  }
  return [...files];
}

/** Resolves to the network's answer, or to null when it fails or takes longer than timeoutMs */
function networkWithin(fetchImpl, request, timeoutMs) {
  return new Promise(resolve => {
    const timer = setTimeout(() => resolve(null), timeoutMs);
    fetchImpl(request).then(
      response => {
        clearTimeout(timer);
        resolve(response);
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      },
    );
  });
}

/** Whether a network answer is worth keeping (a whole, same-site, successful answer) */
function isKeepable(response) {
  return (
    !!response &&
    response.ok &&
    response.status === 200 &&
    (response.type === 'basic' || response.type === 'default' || !response.type)
  );
}

/**
 * A page: the network's answer when it comes in time (and keeps it), otherwise the kept start page, since
 * every path of the app is the same single page. A late network answer still replaces the kept copy, so the
 * next visit opens the newer build.
 */
async function answerPage({ request, cache, fetchImpl, timeoutMs = PAGE_TIMEOUT_MS, startUrl }) {
  const network = fetchImpl(request).then(
    response => {
      if (isKeepable(response)) void Promise.resolve(cache.put(startUrl, response.clone())).catch(() => {});
      return response;
    },
    () => null,
  );
  const inTime = await networkWithin(() => network, request, timeoutMs);
  if (inTime) return inTime;
  const kept = await cache.match(startUrl);
  if (kept) return kept;
  // Nothing kept yet: wait for the network after all
  const late = await network;
  return late || Response.error();
}

/** A file whose path has a hash: the kept copy, or the network's answer (kept for next time) */
async function answerHashed({ request, cache, fetchImpl }) {
  const kept = await cache.match(request);
  if (kept) return kept;
  const response = await fetchImpl(request);
  if (isKeepable(response)) await cache.put(request, response.clone()).catch(() => {});
  return response;
}

/** Any other same-site file: the network's answer (kept), or the kept copy when offline */
async function answerOther({ request, cache, fetchImpl }) {
  try {
    const response = await fetchImpl(request);
    if (isKeepable(response)) await cache.put(request, response.clone()).catch(() => {});
    return response;
  } catch (error) {
    const kept = await cache.match(request);
    if (kept) return kept;
    throw error;
  }
}

const helpers = {
  CACHE_PREFIX,
  PAGE_TIMEOUT_MS,
  cacheNameFor,
  buildOfCache,
  cachesToDelete,
  buildFromScriptUrl,
  routeFor,
  filesInHtml,
  isKeepable,
  answerPage,
  answerHashed,
  answerOther,
};
globalThis.__recuperoOfflineWorker = helpers;

const isServiceWorker =
  typeof ServiceWorkerGlobalScope !== 'undefined' && globalThis instanceof ServiceWorkerGlobalScope;

if (isServiceWorker) {
  const worker = globalThis;
  const build = buildFromScriptUrl(worker.location.href);
  const cacheName = cacheNameFor(build);
  const startUrl = new URL('/', worker.location.origin).href;
  // The build the worker before this one kept, so a tab still open on it can finish loading
  let previousBuild = null;

  worker.addEventListener('install', event => {
    previousBuild = worker.registration.active ? buildFromScriptUrl(worker.registration.active.scriptURL) : null;
    event.waitUntil(
      (async () => {
        const cache = await caches.open(cacheName);
        const page = await fetch(startUrl, { cache: 'reload' });
        if (!page.ok) throw new Error(`Start page answered ${page.status}`);
        const html = await page.clone().text();
        // The page and the files it names must all be kept, or the worker isn't installed (and the old one stays)
        await cache.addAll(filesInHtml(html, worker.location.origin).map(url => new Request(url, { cache: 'reload' })));
        await cache.put(startUrl, page);
        await worker.skipWaiting();
      })(),
    );
  });

  worker.addEventListener('activate', event => {
    event.waitUntil(
      (async () => {
        const keep = [build, previousBuild].filter(Boolean);
        for (const name of cachesToDelete(await caches.keys(), keep.length > 0 ? keep : [build])) {
          await caches.delete(name);
        }
        await worker.clients.claim();
      })(),
    );
  });

  // The page sends the files it loaded before this worker took over (fonts, pictures), to keep them too
  worker.addEventListener('message', event => {
    const data = event.data;
    if (!data || data.type !== 'keep-files' || !Array.isArray(data.urls)) return;
    event.waitUntil(
      (async () => {
        const cache = await caches.open(cacheName);
        for (const url of data.urls) {
          if (typeof url !== 'string') continue;
          if (routeFor({ url, method: 'GET', origin: worker.location.origin }) === 'skip') continue;
          if (await cache.match(url)) continue;
          try {
            const response = await fetch(url);
            if (isKeepable(response)) await cache.put(url, response);
          } catch {
            // Try again on the next visit
          }
        }
      })(),
    );
  });

  worker.addEventListener('fetch', event => {
    const request = event.request;
    const route = routeFor({
      url: request.url,
      method: request.method,
      mode: request.mode,
      origin: worker.location.origin,
      hasRange: request.headers.has('range'),
    });
    if (route === 'skip') return;
    event.respondWith(
      (async () => {
        const cache = await caches.open(cacheName);
        const fetchImpl = r => fetch(r);
        if (route === 'page') return answerPage({ request, cache, fetchImpl, startUrl });
        // A file the previous build's tab still asks for is in that build's cache
        if (route === 'hashed') {
          const elsewhere = await caches.match(request);
          if (elsewhere) return elsewhere;
          return answerHashed({ request, cache, fetchImpl });
        }
        return answerOther({ request, cache, fetchImpl });
      })(),
    );
  });
}
