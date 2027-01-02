import AsyncStorage from '@react-native-async-storage/async-storage';

import { Settings } from 'react-native';
import type { LastScreenRoute } from './last-screen-utils';

const ROUTES_KEY = 'recupero.last-screen';
/** Set while the app reopens on a saved screen; still there next launch means that screen crashed it. */
const RESTORING_KEY = 'recupero.last-screen-restoring';

export async function saveLastScreen(routes: readonly LastScreenRoute[] | undefined): Promise<void> {
  if (!routes) return;
  try {
    await AsyncStorage.setItem(ROUTES_KEY, JSON.stringify(routes.map(({ name, params }) => ({ name, params }))));
  } catch {
    // Storage full or blocked: the app just opens on the default screen next time
  }
}

/**
 * The stack to open on: `startRoutes` when a start-up screen is chosen, else the saved one. Neither when opening it
 * did not get through last time.
 */
export async function loadLastScreen(startRoutes?: LastScreenRoute[]): Promise<unknown> {
  // Test branch only (REC-197): the stack to open on comes as a launch argument
  const stack = process.env.EXPO_PUBLIC_REPRO === '1' ? Settings.get('reproStack') : undefined;
  if (stack) {
    return String(stack)
      .split(',')
      .map(name => (name === 'Settings' ? { name, params: { tab: 'app' } } : { name }));
  }
  try {
    if ((await AsyncStorage.getItem(RESTORING_KEY)) != null) {
      await AsyncStorage.multiRemove([ROUTES_KEY, RESTORING_KEY]);
      return undefined;
    }
    const raw = startRoutes ? null : await AsyncStorage.getItem(ROUTES_KEY);
    if (!startRoutes && !raw) return undefined;
    await AsyncStorage.setItem(RESTORING_KEY, '1');
    return startRoutes ?? JSON.parse(raw as string);
  } catch {
    return undefined;
  }
}

export async function markLastScreenRestored(): Promise<void> {
  try {
    await AsyncStorage.removeItem(RESTORING_KEY);
  } catch {
    // The next launch starts on the default screen
  }
}
