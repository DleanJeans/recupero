import { vi } from 'vitest';

const platform = vi.hoisted(() => ({ OS: 'android' }));
const installedAt = vi.hoisted(() => vi.fn(async () => new Date('2026-12-01T00:00:00Z')));

vi.mock('react-native', () => ({ Platform: platform }));
vi.mock('expo-updates', () => ({ channel: 'preview' }));
vi.mock('expo-application', () => ({ getLastUpdateTimeAsync: installedAt }));

const release = (at: string) => [{ name: 'recupero-dev-preview-1', html_url: 'https://x/1', published_at: at }];
const fetchMock = vi.fn();
const answer = (at: string) => fetchMock.mockResolvedValue({ ok: true, json: async () => release(at) });

async function loadStore() {
  vi.resetModules();
  return (await import('../src/store/new-apk-store')).useNewApkStore;
}

beforeEach(() => {
  platform.OS = 'android';
  fetchMock.mockReset();
  vi.stubGlobal('__DEV__', false);
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe('new APK store', () => {
  it('holds a build newer than the installed one', async () => {
    const store = await loadStore();
    answer('2026-12-02T00:00:00Z');
    await store.getState().check();
    expect(store.getState().release?.url).toBe('https://x/1');
  });

  it('holds nothing for the installed build', async () => {
    const store = await loadStore();
    answer('2026-11-30T00:00:00Z');
    await store.getState().check();
    expect(store.getState().release).toBeNull();
  });

  it('asks once for badges that show up together, and again when forced', async () => {
    const store = await loadStore();
    answer('2026-12-02T00:00:00Z');
    await Promise.all([store.getState().check(), store.getState().check()]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await store.getState().check(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('asks again right away after being offline', async () => {
    const store = await loadStore();
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await store.getState().check();
    answer('2026-12-02T00:00:00Z');
    await store.getState().check();
    expect(store.getState().release).not.toBeNull();
  });

  it('never asks on the iPhone', async () => {
    const store = await loadStore();
    platform.OS = 'ios';
    await store.getState().check(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
