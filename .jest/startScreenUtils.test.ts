import { loadLastScreen } from '../src/utils/last-screen-storage';
import { getRestorableRoutes } from '../src/utils/last-screen-utils';
import {
  getStartRoutes,
  getStartScreenOptions,
  LAST_SCREEN,
  reopensScreens,
} from '../src/utils/start-screen-utils';

const saved = new Map<string, string>();

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => saved.get(key) ?? null,
    setItem: async (key: string, value: string) => void saved.set(key, value),
    removeItem: async (key: string) => void saved.delete(key),
    multiRemove: async (keys: string[]) => keys.forEach(key => saved.delete(key)),
  },
}));

beforeEach(() => saved.clear());

describe('getStartRoutes', () => {
  it('leaves "last screen" and unknown ids to the saved screen', () => {
    expect(getStartRoutes(LAST_SCREEN)).toBeUndefined();
    expect(getStartRoutes('gone')).toBeUndefined();
    expect(getStartRoutes('away')).toBeUndefined();
  });

  it('opens a chosen screen with the default screen under it', () => {
    expect(getStartRoutes('timer')).toEqual([{ name: 'Dashboard' }, { name: 'Timer' }]);
    expect(getStartRoutes('routines')).toEqual([{ name: 'Dashboard' }, { name: 'Home' }]);
    expect(getStartRoutes('dashboard')).toEqual([{ name: 'Dashboard' }]);
  });

  it('survives restoring for every screen on offer', () => {
    for (const { id } of getStartScreenOptions()) {
      const routes = getStartRoutes(id);
      expect(getRestorableRoutes(routes)).toEqual(routes);
    }
  });
});

describe('loadLastScreen with a start screen', () => {
  const start = [{ name: 'Dashboard' }, { name: 'Timer' }];

  it('opens the start screen instead of the saved one', async () => {
    saved.set('recupero.last-screen', JSON.stringify([{ name: 'Cues' }]));
    expect(await loadLastScreen(start)).toEqual(start);
  });

  it('skips a start screen that did not get through last time', async () => {
    await loadLastScreen(start);
    // Not marked as restored: the app crashed on it
    expect(await loadLastScreen(start)).toBeUndefined();
  });
});

describe('reopensScreens', () => {
  it('is off on iPhone only, while it can freeze there', () => {
    expect(reopensScreens('ios')).toBe(false);
    expect(reopensScreens('android')).toBe(true);
    expect(reopensScreens('web')).toBe(true);
  });
});
