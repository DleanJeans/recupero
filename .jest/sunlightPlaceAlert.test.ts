const scheduled: Array<{ identifier?: string; content: { title: string; body: string }; trigger: unknown }> = [];
const cancelled: string[] = [];

vi.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { TIME_INTERVAL: 'timeInterval' },
  getAllScheduledNotificationsAsync: async () =>
    scheduled.filter(request => request.identifier).map(request => ({ identifier: request.identifier })),
  scheduleNotificationAsync: async (request: (typeof scheduled)[number]) => {
    scheduled.push(request);
    return request.identifier ?? 'id';
  },
  cancelScheduledNotificationAsync: async (identifier: string) => {
    cancelled.push(identifier);
    const index = scheduled.findIndex(request => request.identifier === identifier);
    if (index >= 0) scheduled.splice(index, 1);
  },
}));
vi.mock('../src/utils/reminder-notifications', () => ({
  REMINDER_CHANNEL_ID: 'reminders',
  hasNotificationPermission: async () => true,
  setupReminderNotifications: async () => undefined,
}));
vi.mock('../src/store/cues-store', () => ({
  useCuesStore: {
    getState: () => ({ places: [{ id: 'home', name: 'Home', lat: 10.8, lng: 106.7, radiusM: 100, isHome: true }] }),
  },
}));
vi.mock('../src/utils/sunlight-persist', () => ({
  sunlightStorage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined },
}));

import { useSunlightStore } from '../src/store/sunlight-store';
import { notifySunlightPlaceEvent } from '../src/utils/sunlight-place-alert';
import {
  getSunlightArriveAlertId,
  getSunlightPlaceAlertContent,
  isSunUpAt,
  shouldSendSunlightPlaceAlert,
} from '../src/utils/sunlight-place-alert-utils';

const saigon = { lat: 10.8, lng: 106.7 };
// 2026-12-20 12:00 and 23:00 in Ho Chi Minh City (UTC+7).
const noon = Date.UTC(2026, 11, 20, 5);
const night = Date.UTC(2026, 11, 20, 16);

describe('sunlight place alert content', () => {
  it('names the place you arrived at', () => {
    expect(getSunlightPlaceAlertContent('enter', 'Gym', true).title).toBe('Arrived at Gym');
  });
  it('says counting started when you leave in daylight', () => {
    const content = getSunlightPlaceAlertContent('exit', 'Home', true);
    expect(content.title).toBe('Left Home');
    expect(content.body).toContain('counting');
  });
  it('says nothing counts when you leave after sunset', () => {
    expect(getSunlightPlaceAlertContent('exit', 'Home', false).body).toContain('sun is down');
  });
});

describe('isSunUpAt', () => {
  it('knows noon from night', () => {
    expect(isSunUpAt(noon, saigon)).toBe(true);
    expect(isSunUpAt(night, saigon)).toBe(false);
  });
  it('treats an unknown position as daylight', () => {
    expect(isSunUpAt(night, undefined)).toBe(true);
  });
});

describe('shouldSendSunlightPlaceAlert', () => {
  const base = { enabled: true, placeAlerts: true, pause: undefined, now: noon };
  it('sends while tracking with the setting on', () => {
    expect(shouldSendSunlightPlaceAlert(base)).toBe(true);
  });
  it('stays quiet when the setting or tracking is off', () => {
    expect(shouldSendSunlightPlaceAlert({ ...base, placeAlerts: false })).toBe(false);
    expect(shouldSendSunlightPlaceAlert({ ...base, enabled: false })).toBe(false);
  });
  it('stays quiet while paused', () => {
    expect(shouldSendSunlightPlaceAlert({ ...base, pause: { start: noon - 1000, until: noon + 60_000 } })).toBe(false);
  });
});

describe('notifySunlightPlaceEvent', () => {
  beforeEach(() => {
    scheduled.length = 0;
    cancelled.length = 0;
    useSunlightStore.setState({ enabled: true, placeAlerts: true, pause: undefined, enterDwellMin: 3, samples: [] });
  });

  it('waits the stay time before saying you arrived', async () => {
    await notifySunlightPlaceEvent('enter', 'home', noon);
    expect(scheduled).toHaveLength(1);
    expect(scheduled[0].identifier).toBe(getSunlightArriveAlertId('home'));
    expect(scheduled[0].trigger).toMatchObject({ seconds: 180 });
  });

  it('does not restart the wait on a repeated arrive', async () => {
    await notifySunlightPlaceEvent('enter', 'home', noon);
    await notifySunlightPlaceEvent('enter', 'home', noon + 1000);
    expect(scheduled).toHaveLength(1);
  });

  it('says nothing when you leave before the stay counted (driving past)', async () => {
    await notifySunlightPlaceEvent('enter', 'home', noon);
    await notifySunlightPlaceEvent('exit', 'home', noon + 60_000);
    expect(cancelled).toEqual([getSunlightArriveAlertId('home')]);
    expect(scheduled).toHaveLength(0);
  });

  it('says you left once the arrival had counted', async () => {
    await notifySunlightPlaceEvent('exit', 'home', noon);
    expect(scheduled).toHaveLength(1);
    expect(scheduled[0].content.title).toBe('Left Home');
  });

  it('arrives right away when the stay is set to Instant', async () => {
    useSunlightStore.setState({ enterDwellMin: 0 });
    await notifySunlightPlaceEvent('enter', 'home', noon);
    expect(scheduled[0].content.title).toBe('Arrived at Home');
    expect((scheduled[0].trigger as { seconds?: number } | null)?.seconds).toBeUndefined();
  });

  it('sends nothing with the setting off', async () => {
    useSunlightStore.setState({ placeAlerts: false });
    await notifySunlightPlaceEvent('exit', 'home', noon);
    expect(scheduled).toHaveLength(0);
  });
});
