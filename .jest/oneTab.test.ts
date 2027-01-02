import { afterEach, describe, expect, it, vi } from 'vitest';

/** A window whose lock request gets the lock (true), finds it taken (false), and records how it was asked */
function fakeWindow(free: boolean, takeOver = false) {
  const saved = new Map<string, string>(takeOver ? [['recupero-take-over', '1']] : []);
  const asked: LockOptions[] = [];
  let steal = () => {};
  const reload = vi.fn();
  vi.stubGlobal('window', {
    location: { reload },
    sessionStorage: {
      getItem: (key: string) => saved.get(key) ?? null,
      removeItem: (key: string) => saved.delete(key),
    },
    navigator: {
      locks: {
        request: (_name: string, options: LockOptions, run: (lock: object | null) => unknown) => {
          asked.push(options);
          return new Promise((resolve, reject) => {
            steal = () => reject(new Error('AbortError'));
            void Promise.resolve(run(free || options.steal ? {} : null)).then(resolve);
          });
        },
      },
    },
  });
  // The "already open" screen
  const element = () => ({ style: {}, appendChild: () => {}, setAttribute: () => {} });
  const createElement = vi.fn(element);
  vi.stubGlobal('document', { body: element(), createElement });
  return { asked, reload, createElement, saved, steal: () => steal() };
}

const claim = async () => {
  vi.resetModules();
  const { claimTab } = await import('../src/web/one-tab');
  let may = false;
  void claimTab().then(() => {
    may = true;
  });
  await new Promise(resolve => setTimeout(resolve));
  return () => may;
};

describe('one web tab at a time', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('lets the only tab read and write, and starts over when another takes it', async () => {
    const tab = fakeWindow(true);
    const may = await claim();
    expect(may()).toBe(true);
    expect(tab.createElement).not.toHaveBeenCalled();
    tab.steal();
    await new Promise(resolve => setTimeout(resolve));
    expect(tab.reload).toHaveBeenCalledOnce();
  });

  it('never lets a second tab in, and shows that the app is already open', async () => {
    const tab = fakeWindow(false);
    const may = await claim();
    expect(may()).toBe(false);
    expect(tab.createElement).toHaveBeenCalled();
    expect(tab.reload).not.toHaveBeenCalled();
  });

  it('takes the app over after Use here', async () => {
    const tab = fakeWindow(false, true);
    const may = await claim();
    expect(may()).toBe(true);
    expect(tab.asked).toEqual([{ steal: true }]);
    expect(tab.saved.size).toBe(0);
  });
});
