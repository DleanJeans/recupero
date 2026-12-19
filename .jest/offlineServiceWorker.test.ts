import '../public/sw.js';
import { isBrowserOffline, shouldSyncOnReconnect } from '../src/utils/cloud-sync-schedule';
import { sameOriginResourceUrls, serviceWorkerUrl } from '../src/utils/web-offline';

// public/sw.js puts its helpers here when loaded outside a service worker
const sw = (globalThis as any).__recuperoOfflineWorker;
const ORIGIN = 'https://recupero.expo.app';
const START = `${ORIGIN}/`;

/** A Cache with just what the worker uses */
function fakeCache(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial).map(([url, body]) => [url, new Response(body)]));
  const key = (r: string | Request) => (typeof r === 'string' ? r : r.url);
  return {
    store,
    match: vi.fn(async (r: string | Request) => store.get(key(r))?.clone()),
    put: vi.fn(async (r: string | Request, response: Response) => {
      store.set(key(r), response);
    }),
  };
}

const ok = (body: string) => new Response(body, { status: 200 });

describe('service worker routes', () => {
  const route = (path: string, extra: object = {}) =>
    sw.routeFor({ url: `${ORIGIN}${path}`, method: 'GET', origin: ORIGIN, ...extra });

  it('answers app pages, hashed files and other same-site files', () => {
    expect(route('/settings', { mode: 'navigate' })).toBe('page');
    expect(route('/_expo/static/js/web/index-abc123.js')).toBe('hashed');
    expect(route('/assets/assets/fonts/GoogleSans.abc.ttf')).toBe('hashed');
    expect(route('/favicon.ico')).toBe('other');
  });

  it('leaves update checks, the worker, extension zips, other sites and writes to the network', () => {
    expect(route('/build-id.json?t=1')).toBe('skip');
    expect(route('/sw.js?build=abc')).toBe('skip');
    expect(route('/extension/recupero-chrome.zip')).toBe('skip');
    expect(route('/', { method: 'POST' })).toBe('skip');
    expect(route('/assets/x.mp4', { hasRange: true })).toBe('skip');
    expect(
      sw.routeFor({ url: 'https://firestore.googleapis.com/x', method: 'GET', origin: ORIGIN, mode: 'cors' }),
    ).toBe('skip');
  });
});

describe('service worker builds', () => {
  it('reads the build from the worker address made by the app', () => {
    expect(serviceWorkerUrl('abc 1')).toBe('/sw.js?build=abc%201');
    expect(sw.buildFromScriptUrl(`${ORIGIN}${serviceWorkerUrl('abc 1')}`)).toBe('abc 1');
    expect(sw.buildFromScriptUrl(`${ORIGIN}/sw.js`)).toBe('');
  });

  it('deletes only our caches of builds that are not kept', () => {
    const names = [sw.cacheNameFor('new'), sw.cacheNameFor('old'), sw.cacheNameFor('older'), 'someone-else'];
    expect(sw.cachesToDelete(names, ['new', 'old'])).toEqual([sw.cacheNameFor('older')]);
  });
});

describe('filesInHtml', () => {
  it('lists the same-site files the page names, without update checks or other sites', () => {
    const html = `<link rel="icon" href="/favicon.ico" /><script src="/_expo/static/js/web/index-abc.js" defer></script>
      <script src="https://example.com/x.js"></script><link href="/build-id.json"><a href="#top">`;
    expect(sw.filesInHtml(html, ORIGIN)).toEqual([
      `${ORIGIN}/favicon.ico`,
      `${ORIGIN}/_expo/static/js/web/index-abc.js`,
    ]);
  });
});

describe('answerPage', () => {
  const request = new Request(`${ORIGIN}/settings`);

  it('uses the network when it answers in time, and keeps it as the start page', async () => {
    const cache = fakeCache({ [START]: 'old build' });
    const response = await sw.answerPage({ request, cache, fetchImpl: async () => ok('new build'), startUrl: START });
    expect(await response.text()).toBe('new build');
    await vi.waitFor(() => expect(cache.put).toHaveBeenCalled());
    expect(await cache.store.get(START)?.text()).toBe('new build');
  });

  it('opens the kept start page when offline', async () => {
    const cache = fakeCache({ [START]: 'kept build' });
    const fetchImpl = async () => {
      throw new TypeError('Failed to fetch');
    };
    const response = await sw.answerPage({ request, cache, fetchImpl, startUrl: START });
    expect(await response.text()).toBe('kept build');
  });

  it('opens the kept start page when the network is too slow, and keeps the late answer for next time', async () => {
    const cache = fakeCache({ [START]: 'kept build' });
    let answer: (r: Response) => void = () => {};
    const fetchImpl = () => new Promise<Response>(resolve => (answer = resolve));
    const response = await sw.answerPage({ request, cache, fetchImpl, startUrl: START, timeoutMs: 5 });
    expect(await response.text()).toBe('kept build');
    answer(ok('new build'));
    await vi.waitFor(async () => expect(await cache.store.get(START)?.clone().text()).toBe('new build'));
  });

  it('does not keep an error page', async () => {
    const cache = fakeCache({ [START]: 'kept build' });
    const fetchImpl = async () => new Response('down', { status: 503 });
    const response = await sw.answerPage({ request, cache, fetchImpl, startUrl: START });
    expect(response.status).toBe(503);
    expect(cache.put).not.toHaveBeenCalled();
  });
});

describe('answerHashed and answerOther', () => {
  const file = new Request(`${ORIGIN}/_expo/static/js/web/index-abc.js`);

  it('serves a hashed file from the copy without asking the network', async () => {
    const cache = fakeCache({ [file.url]: 'kept js' });
    const fetchImpl = vi.fn();
    const response = await sw.answerHashed({ request: file, cache, fetchImpl });
    expect(await response.text()).toBe('kept js');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('keeps a hashed file the first time it loads', async () => {
    const cache = fakeCache();
    await sw.answerHashed({ request: file, cache, fetchImpl: async () => ok('js') });
    expect(await cache.store.get(file.url)?.text()).toBe('js');
  });

  it('falls back to the copy of another file when offline', async () => {
    const icon = new Request(`${ORIGIN}/favicon.ico`);
    const cache = fakeCache({ [icon.url]: 'kept icon' });
    const fetchImpl = async () => {
      throw new TypeError('Failed to fetch');
    };
    expect(await (await sw.answerOther({ request: icon, cache, fetchImpl })).text()).toBe('kept icon');
    await expect(sw.answerOther({ request: new Request(`${ORIGIN}/missing.png`), cache, fetchImpl })).rejects.toThrow(
      'Failed to fetch',
    );
  });
});

describe('app side', () => {
  it('sends the worker only the same-site files already loaded', () => {
    const entries = [
      { name: `${ORIGIN}/assets/a.ttf` },
      { name: `${ORIGIN}/assets/a.ttf` },
      { name: 'https://firestore.googleapis.com/x' },
      { name: 'not a url' },
    ];
    expect(sameOriginResourceUrls(entries, ORIGIN)).toEqual([`${ORIGIN}/assets/a.ttf`]);
  });

  it('skips Cloud sync only when the browser says it is offline', () => {
    expect(isBrowserOffline({ onLine: false })).toBe(true);
    expect(isBrowserOffline({ onLine: true })).toBe(false);
    expect(isBrowserOffline({})).toBe(false);
    expect(isBrowserOffline(undefined)).toBe(false);
  });

  it('syncs on reconnect when changes wait or the last sync is old', () => {
    const now = 10 * 60_000;
    expect(shouldSyncOnReconnect({ dirty: true, lastSyncAt: now, now })).toBe(true);
    expect(shouldSyncOnReconnect({ dirty: false, lastSyncAt: null, now })).toBe(true);
    expect(shouldSyncOnReconnect({ dirty: false, lastSyncAt: now - 60_000, now })).toBe(false);
    expect(shouldSyncOnReconnect({ dirty: false, lastSyncAt: 0, now })).toBe(true);
  });
});
