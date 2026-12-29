import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import { getPhoneChoices } from './phone-utils';

export interface PickedContact {
  name: string;
  numbers: string[];
}

export type ContactPick =
  | { status: 'picked'; contact: PickedContact }
  | { status: 'cancelled' }
  /** No contacts permission. `canAskAgain` false means only the phone's settings can allow it now. */
  | { status: 'denied'; canAskAgain: boolean }
  /** This install of the app is older than contact picking. */
  | { status: 'outdated' };

interface WebContactsApi {
  select: (properties: string[]) => Promise<{ name?: string[]; tel?: string[] }[]>;
}

/** The browser's contact picker: Chrome on Android has one, most others don't. */
const webContacts = () => (globalThis.navigator as { contacts?: WebContactsApi } | undefined)?.contacts;

/** False in browsers without a contact picker, where the button is hidden. */
export function canPickContact(): boolean {
  return Platform.OS !== 'web' || webContacts()?.select != null;
}

/** Opens the system's contact list, asking for permission first where the phone needs it (Android). */
export async function pickContact(): Promise<ContactPick> {
  if (Platform.OS === 'web') {
    const [picked] = (await webContacts()?.select(['name', 'tel'])) ?? [];
    if (!picked) return { status: 'cancelled' };
    return { status: 'picked', contact: { name: picked.name?.[0] ?? '', numbers: getPhoneChoices(picked.tel ?? []) } };
  }
  // An update can reach an app built before the contacts library was in it, and loading the library there throws
  if (!requireOptionalNativeModule('ExpoContacts')) return { status: 'outdated' };
  const Contacts = require('expo-contacts/legacy') as typeof import('expo-contacts/legacy');
  if (Platform.OS === 'android') {
    const { granted, canAskAgain } = await Contacts.requestPermissionsAsync();
    if (!granted) return { status: 'denied', canAskAgain };
  }
  const picked = await Contacts.presentContactPickerAsync();
  if (!picked) return { status: 'cancelled' };
  const numbers = getPhoneChoices((picked.phoneNumbers ?? []).map(phone => phone.number ?? ''));
  return { status: 'picked', contact: { name: picked.name ?? '', numbers } };
}
