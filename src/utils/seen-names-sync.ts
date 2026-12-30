import { AppUsage } from '../../modules/app-usage';
import { useSeenNamesStore } from '../store/seen-names-store';
import { mergeSeenNames, mergeSeenNumbers } from './seen-name-utils';

/** Whether this build can read chat names at all. */
export const canReadChatNames = () => AppUsage?.getChatEvents != null;

/** Saves the chat names and WhatsApp numbers the phone noted lately, which it only keeps for about a week. */
export async function collectSeenNames(): Promise<void> {
  if (!AppUsage) return;
  // Also takes in what is still in the notification shade
  AppUsage.readShowingNotifications?.();
  const now = Date.now();
  const [marks, events, numbers] = await Promise.all([
    AppUsage.getNameMarks?.(0, now) ?? [],
    AppUsage.getChatEvents?.(0, now) ?? [],
    AppUsage.getWhatsAppNumbers?.() ?? [],
  ]);
  useSeenNamesStore.setState(state => {
    const names = mergeSeenNames(state.names, marks, events);
    const merged = mergeSeenNumbers(state.numbers, numbers);
    return names === state.names && merged === state.numbers ? state : { names, numbers: merged };
  });
}
