import { useBehaviorStore } from '../src/store/behavior-store';
import { useHealthStore } from '../src/store/health-store';
import type { LogEntry } from '../src/types/behavior';
import type { HealthSleep } from '../src/types/health';
import { syncGoogleHealth } from '../src/utils/google-health-sync';

const google = vi.hoisted(() => ({
  renew: vi.fn(),
  sleeps: [] as unknown[],
  since: [] as number[],
}));

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} },
}));
vi.mock('react-native', () => ({
  AppState: { currentState: 'active', addEventListener: () => ({ remove: () => {} }) },
  Platform: { OS: 'ios', select: (options: Record<string, unknown>) => options.ios ?? options.default },
}));
vi.mock('../src/utils/reminder-notifications', () => ({ presentReminderNotification: async () => {} }));
vi.mock('../src/utils/google-health-auth', () => ({ getFreshTokens: google.renew }));
vi.mock('../src/utils/google-health-api', () => ({
  GoogleHealthError: class extends Error {},
  fetchSleeps: async (_: string, since: number) => {
    google.since.push(since);
    return google.sleeps;
  },
  fetchAzmDays: async () => [],
}));

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2027, 0, 2, 2);
const tokens = { accessToken: 'a', refreshToken: 'r', expiresAt: NOW + HOUR };
const night = (daysAgo: number): HealthSleep => ({
  id: `sleep/${daysAgo}`,
  start: NOW - daysAgo * DAY - 9 * HOUR,
  end: NOW - daysAgo * DAY - HOUR,
  asleepMinutes: 420,
});
const fromFitbit = (sleep: HealthSleep): LogEntry => ({
  id: `android-${sleep.id}`,
  timestamp: sleep.start,
  endTimestamp: sleep.end,
  source: 'google-health',
  externalId: sleep.id,
  sleep: { asleepMinutes: sleep.asleepMinutes },
});
const sleepBehavior = (logs: LogEntry[]) =>
  ({ id: 'sleep', name: 'Sleep', type: 'desirable', logs }) as unknown as ReturnType<
    typeof useBehaviorStore.getState
  >['behaviors'][number];
const loggedSleeps = () =>
  useBehaviorStore
    .getState()
    .behaviors.find(b => b.id === 'sleep')
    ?.logs.map(log => log.externalId);

describe('Fitbit sleep on a new phone (REC-193)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    google.renew.mockReset();
    google.renew.mockImplementation(async () => tokens);
    google.sleeps = [night(0), night(5)];
    google.since = [];
    useBehaviorStore.setState({ behaviors: [] });
    useHealthStore.setState({
      tokens,
      sleepBehaviorId: undefined,
      sleepOff: undefined,
      sleepSyncedTo: undefined,
      importedSleepIds: [],
      lastSyncAt: undefined,
      lastError: undefined,
    });
  });
  afterEach(() => vi.useRealTimers());

  it('logs sleep to the behaviour another device uses, with nothing picked here', async () => {
    useBehaviorStore.setState({ behaviors: [sleepBehavior([fromFitbit(night(5))])] });
    await syncGoogleHealth();
    expect(loggedSleeps()).toEqual(['sleep/5', 'sleep/0']);
    expect(useHealthStore.getState()).toMatchObject({ sleepBehaviorId: 'sleep', sleepSyncedTo: 'sleep' });
  });

  it("reads the whole week once Cloud sync brings the behaviour, even right after a sync that couldn't", async () => {
    await syncGoogleHealth();
    expect(google.since).toEqual([]);
    useBehaviorStore.setState({ behaviors: [sleepBehavior([fromFitbit(night(5))])] });
    await syncGoogleHealth();
    expect(google.since).toEqual([NOW - 7 * DAY]);
    expect(loggedSleeps()).toContain('sleep/0');
    // Filled now, so the next one waits its 15 minutes
    await syncGoogleHealth();
    expect(google.since).toHaveLength(1);
  });

  it("stays off after Don't sync sleep", async () => {
    useBehaviorStore.setState({ behaviors: [sleepBehavior([fromFitbit(night(5))])] });
    useHealthStore.getState().setSleepBehavior(undefined);
    await syncGoogleHealth();
    expect(loggedSleeps()).toEqual(['sleep/5']);
  });

  it('tries again when the request to renew the sign-in is lost', async () => {
    google.renew.mockRejectedValueOnce(new Error('The network connection was lost.'));
    await syncGoogleHealth();
    expect(useHealthStore.getState()).toMatchObject({ tokens, lastError: undefined, lastSyncAt: NOW });
  });

  it('stays connected without a network, and signs out only when Google says so', async () => {
    google.renew.mockRejectedValue(new Error('The Internet connection appears to be offline.'));
    await syncGoogleHealth();
    expect(useHealthStore.getState().tokens).toEqual(tokens);
    expect(useHealthStore.getState().lastError).toContain('reach Google');
    google.renew.mockRejectedValue(Object.assign(new Error('revoked'), { code: 'invalid_grant' }));
    await syncGoogleHealth();
    expect(useHealthStore.getState().tokens).toBeUndefined();
    expect(useHealthStore.getState().lastError).toContain('signed you out');
  });
});
