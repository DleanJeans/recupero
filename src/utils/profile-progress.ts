import type { Person } from '../types/person';
import { parseBirthday } from './people-utils';
import { parsePreferences } from './preference-utils';
import { getOtherNames } from './social-name-utils';

/** The details a profile's progress bar counts. The name is left out: nobody is saved without one. */
export const PROFILE_ITEMS = ['photo', 'nickname', 'phone', 'birthday', 'livesAt', 'preferences'] as const;

export type ProfileItem = (typeof PROFILE_ITEMS)[number];

export const PROFILE_ITEM_LABELS: Record<ProfileItem, string> = {
  photo: 'Photo',
  nickname: 'Also known as',
  phone: 'Phone',
  birthday: 'Birthday',
  livesAt: 'Lives at',
  preferences: 'Preferences',
};

/** The emoji a person starts with, which doesn't count as a picked photo. */
const DEFAULT_PHOTO = '🧑';

type ProfileDetails = Pick<Person, 'emoji' | 'nicknames' | 'socials' | 'phone' | 'birthday' | 'preferences'>;

export interface ProfileProgressCount {
  done: number;
  total: number;
  missing: ProfileItem[];
}

/** How filled a profile is. `hasPlace`: they're linked to a saved place (a typed old address doesn't count). */
export function getProfileProgress(person: ProfileDetails, hasPlace: boolean): ProfileProgressCount {
  const filled: Record<ProfileItem, boolean> = {
    photo: person.emoji !== '' && person.emoji !== DEFAULT_PHOTO,
    nickname: getOtherNames(person).length > 0,
    phone: person.phone.trim() !== '',
    birthday: parseBirthday(person.birthday) != null,
    livesAt: hasPlace,
    preferences: parsePreferences(person.preferences).some(row => row.text.trim() !== ''),
  };
  const missing = PROFILE_ITEMS.filter(item => !filled[item]);
  return { done: PROFILE_ITEMS.length - missing.length, total: PROFILE_ITEMS.length, missing };
}
