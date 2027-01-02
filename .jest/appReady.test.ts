import type * as AppReady from '../src/utils/app-ready';

const getPermissionsAsync = vi.hoisted(() => vi.fn(async () => ({ granted: true })));
vi.mock('expo-notifications', () => ({ getPermissionsAsync }));
vi.mock('react-native', () => ({ AppState: { currentState: 'active' } }));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));
vi.mock('../src/utils/reminder-toast', () => ({ showToastForNotification: () => false }));

let appReady: typeof AppReady;

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  getPermissionsAsync.mockClear();
  appReady = await import('../src/utils/app-ready');
});
afterEach(() => vi.useRealTimers());

describe('whenAppReady', () => {
  it('waits for the first screen', async () => {
    const done = vi.fn();
    void appReady.whenAppReady().then(done);
    await vi.advanceTimersByTimeAsync(1000);
    expect(done).not.toHaveBeenCalled();
    appReady.markAppReady();
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toHaveBeenCalled();
  });

  it('gives up waiting when no screen comes, as when the app is started in the background', async () => {
    const done = vi.fn();
    void appReady.whenAppReady().then(done);
    await vi.advanceTimersByTimeAsync(5000);
    expect(done).toHaveBeenCalled();
  });
});

describe('hasNotificationPermission', () => {
  it('asks the phone only once the app shows, so an unanswered question cannot keep it shut', async () => {
    const { hasNotificationPermission } = await import('../src/utils/reminder-notifications');
    const answer = hasNotificationPermission();
    await vi.advanceTimersByTimeAsync(1000);
    expect(getPermissionsAsync).not.toHaveBeenCalled();
    appReady.markAppReady();
    await expect(answer).resolves.toBe(true);
    expect(getPermissionsAsync).toHaveBeenCalledTimes(1);
  });
});
