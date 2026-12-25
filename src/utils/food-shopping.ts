import { useBehaviorStore } from '../store/behavior-store';
import { useSettingsStore } from '../store/settings-store';
import { toDateString } from './date-utils';
import { getNotOnShoppingList } from './fridge-utils';

/** Puts foods on the To buy list, leaving out ones already there. Returns what to tell the user. */
export function addToShoppingList(names: string[]): string {
  const { tasks, addTask } = useBehaviorStore.getState();
  const missing = getNotOnShoppingList(names, tasks ?? []);
  const scheduledDate = toDateString(new Date(), useSettingsStore.getState().dayCutoffHour);
  for (const title of missing) addTask({ title, scheduledDate, stars: 0, list: 'shopping' });
  return missing.length > 0 ? `${missing.join(', ')} added to To buy` : 'Already on To buy';
}
