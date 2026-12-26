const mocks = vi.hoisted(() => ({
  start: vi.fn(),
  stop: vi.fn(),
  permission: vi.fn(),
  position: vi.fn(),
  placeCheck: vi.fn(),
}));

vi.mock('../src/utils/sunlight-persist', () => ({
  sunlightStorage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined },
}));
vi.mock('../modules/sunlight-notification', () => ({
  SunlightNotification: { start: mocks.start, stop: mocks.stop },
}));
vi.mock('expo-location', () => ({
  Accuracy: { High: 4 },
  requestForegroundPermissionsAsync: mocks.permission,
  getCurrentPositionAsync: mocks.position,
}));
vi.mock('../src/utils/sunlight-sync', () => ({
  checkSunlightPlaceNow: mocks.placeCheck,
  getQuickPosition: mocks.position,
}));

import { useSunlightStore } from '../src/store/sunlight-store';
import { syncSunlightNotification } from '../src/utils/sunlight-notification';
import { pauseSunlightHere, startSunlightPause } from '../src/utils/sunlight-pin-pause';

const state = () => useSunlightStore.getState();

beforeEach(() => {
  vi.clearAllMocks();
  useSunlightStore.setState({ pause: undefined, pauses: [] });
  mocks.permission.mockResolvedValue({ status: 'granted' });
  mocks.placeCheck.mockResolvedValue(null);
  mocks.position.mockResolvedValue({ coords: { latitude: 10, longitude: 20 } });
});

describe('tapping Pause', () => {
  it('stops counting right away, and leaves a running pause alone', () => {
    startSunlightPause();
    const first = state().pause;
    expect(first?.until).toBeGreaterThan(Date.now());
    startSunlightPause();
    expect(state().pause).toBe(first);
  });
});

describe('Pause here', () => {
  it('pauses before asking for the location, then drops the pin keeping the start', async () => {
    let atTap: number | undefined;
    mocks.permission.mockImplementation(async () => {
      atTap = state().pause?.start;
      return { status: 'granted' };
    });
    await pauseSunlightHere();
    expect(atTap).toBeDefined();
    expect(state().pause).toMatchObject({ start: atTap, pin: { lat: 10, lng: 20 } });
  });

  it('ends the pause again at a saved place', async () => {
    mocks.placeCheck.mockResolvedValue('home');
    expect(await pauseSunlightHere()).toBe('home');
    expect(state().pause).toBeUndefined();
  });

  it('stays paused when the location cannot be read', async () => {
    mocks.position.mockRejectedValue(new Error('no fix'));
    await expect(pauseSunlightHere()).rejects.toThrow('no fix');
    expect(state().pause).toBeDefined();
    expect(state().pause?.pin).toBeUndefined();
  });

  it('does not pause again if you resumed while it was looking', async () => {
    mocks.position.mockImplementation(async () => {
      state().resumeSunlight();
      return { coords: { latitude: 10, longitude: 20 } };
    });
    await pauseSunlightHere();
    expect(state().pause).toBeUndefined();
  });
});

describe('a choice made while the location is read', () => {
  it('is kept, also when it ends at the same time as the pause the tap started', async () => {
    mocks.position.mockImplementation(async () => {
      state().pauseUntil(state().pause?.until ?? 0);
      return { coords: { latitude: 10, longitude: 20 } };
    });
    await pauseSunlightHere();
    expect(state().pause?.pin).toBeUndefined();
  });
});

describe('paused notification', () => {
  it('is dismissed for a timed pause and a pinned one', () => {
    state().pauseUntil(Date.now() + 60_000);
    syncSunlightNotification();
    expect(mocks.stop).toHaveBeenCalledTimes(1);
    expect(mocks.start).not.toHaveBeenCalled();
    state().pauseUntil(Date.now() + 60_000, { lat: 1, lng: 2 });
    syncSunlightNotification();
    expect(mocks.start).not.toHaveBeenCalled();
  });
});
