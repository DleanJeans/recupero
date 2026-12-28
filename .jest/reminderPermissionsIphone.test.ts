import { vi } from 'vitest';

const appUsage = vi.hoisted(() => ({ available: true }));
vi.mock('react-native', () => ({ Alert: { alert: vi.fn() } }));
vi.mock('../src/utils/app-usage-sync', () => ({
  isAppUsageAvailable: () => appUsage.available,
  isSiteTrackingEnabled: () => false,
}));
vi.mock('../src/utils/reminder-geofencing', () => ({
  hasBackgroundLocationPermission: async () => true,
  requestBackgroundLocationPermission: async () => true,
}));
vi.mock('../src/utils/reminder-notifications', () => ({
  hasNotificationPermission: async () => true,
  requestNotificationPermission: async () => true,
}));

import { requestReminderPermissions } from '../src/utils/reminder-permissions';

describe('reminders for opening an app', () => {
  const trigger = { type: 'app' as const, packageName: 'com.example', appLabel: 'Example' };

  it('ask for the app watcher on Android, and not on iPhone, which has none', async () => {
    expect(await requestReminderPermissions([trigger])).toEqual(['appWatcher']);
    appUsage.available = false;
    expect(await requestReminderPermissions([trigger])).toEqual([]);
  });
});
