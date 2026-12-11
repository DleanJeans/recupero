// expo-notifications for the web version. The library's web build throws on most calls (scheduling,
// categories, the last tapped notification), so on the web notifications are off: every call is a quiet
// no-op, and the phone app keeps sending them. metro.config.js points web imports of expo-notifications here.

export const DEFAULT_ACTION_IDENTIFIER = 'expo.modules.notifications.actions.DEFAULT';

export enum AndroidImportance {
  UNKNOWN = 0,
  UNSPECIFIED = 1,
  NONE = 2,
  MIN = 3,
  LOW = 4,
  DEFAULT = 5,
  HIGH = 6,
  MAX = 7,
}

export enum SchedulableTriggerInputTypes {
  CALENDAR = 'calendar',
  DAILY = 'daily',
  WEEKLY = 'weekly',
  MONTHLY = 'monthly',
  YEARLY = 'yearly',
  DATE = 'date',
  TIME_INTERVAL = 'timeInterval',
}

const denied = { status: 'denied', granted: false, canAskAgain: false, expires: 'never' } as const;

export const getPermissionsAsync = async () => denied;
export const requestPermissionsAsync = async () => denied;
export const scheduleNotificationAsync = async (_request: unknown) => '';
export const cancelScheduledNotificationAsync = async (_id: string) => {};
export const cancelAllScheduledNotificationsAsync = async () => {};
export const dismissNotificationAsync = async (_id: string) => {};
export const dismissAllNotificationsAsync = async () => {};
export const getAllScheduledNotificationsAsync = async (): Promise<never[]> => [];
export const getPresentedNotificationsAsync = async (): Promise<never[]> => [];
export const setNotificationCategoryAsync = async (_id: string, _actions: unknown, _options?: unknown) => null;
export const setNotificationChannelAsync = async (_id: string, _channel: unknown) => null;
export const registerTaskAsync = async (_taskName: string) => null;
export const unregisterTaskAsync = async (_taskName: string) => null;
export const setNotificationHandler = (_handler: unknown) => {};
export const getLastNotificationResponseAsync = async () => null;
export const getLastNotificationResponse = () => null;
export const clearLastNotificationResponseAsync = async () => {};
export const useLastNotificationResponse = () => null;

const noSubscription = { remove: () => {} };
export const addNotificationReceivedListener = (_listener: unknown) => noSubscription;
export const addNotificationResponseReceivedListener = (_listener: unknown) => noSubscription;
export const addPushTokenListener = (_listener: unknown) => noSubscription;
