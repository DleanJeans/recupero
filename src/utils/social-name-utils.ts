import type { Person, SocialApp, SocialName } from '../types/person';

/** A row of the "Also known as" list: a plain nickname, or a name on one app. */
export type SocialRowApp = 'nickname' | SocialApp;

export interface SocialAppInfo {
  id: SocialRowApp;
  label: string;
  /** FontAwesome6 glyph. Zalo has none and is drawn as a letter. */
  icon?: string;
  color: string;
  /** Packages whose chat names are read on the phone, for filling a row from a list. */
  packages?: string[];
}

export const SOCIAL_APPS: SocialAppInfo[] = [
  { id: 'nickname', label: 'Nickname', icon: 'signature', color: '#ccc' },
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    icon: 'whatsapp',
    color: '#25d366',
    packages: ['com.whatsapp', 'com.whatsapp.w4b'],
  },
  {
    id: 'messenger',
    label: 'Messenger',
    icon: 'facebook-messenger',
    color: '#0a84ff',
    packages: ['com.facebook.orca', 'com.facebook.mlite'],
  },
  { id: 'instagram', label: 'Instagram', icon: 'instagram', color: '#e1306c', packages: ['com.instagram.android'] },
  {
    id: 'telegram',
    label: 'Telegram',
    icon: 'telegram',
    color: '#29a9eb',
    packages: ['org.telegram.messenger', 'org.telegram.messenger.web'],
  },
  { id: 'zalo', label: 'Zalo', color: '#0068ff', packages: ['com.zing.zalo'] },
  { id: 'tiktok', label: 'TikTok', icon: 'tiktok', color: '#fff' },
  { id: 'discord', label: 'Discord', icon: 'discord', color: '#5865f2' },
  { id: 'snapchat', label: 'Snapchat', icon: 'snapchat', color: '#fffc00' },
  { id: 'linkedin', label: 'LinkedIn', icon: 'linkedin', color: '#0a66c2' },
];

export const getSocialApp = (id: string) => SOCIAL_APPS.find(app => app.id === id) ?? SOCIAL_APPS[0];

export interface SocialRow {
  app: SocialRowApp;
  name: string;
}

/** Nicknames stay in their old comma separated text, so earlier versions still read them. */
export function toSocialRows(person: Pick<Person, 'nicknames' | 'socials'>): SocialRow[] {
  const nicknames = person.nicknames
    .split(',')
    .map(name => name.trim())
    .filter(Boolean);
  return [
    ...nicknames.map((name): SocialRow => ({ app: 'nickname', name })),
    ...(person.socials ?? []).map(({ app, name }): SocialRow => ({ app, name })),
  ];
}

export function fromSocialRows(rows: SocialRow[]): { nicknames: string; socials: SocialName[] } {
  const filled = rows.filter(row => row.name.trim());
  return {
    nicknames: filled
      .filter(row => row.app === 'nickname')
      .map(row => row.name.trim())
      .join(', '),
    socials: filled.flatMap(row => (row.app === 'nickname' ? [] : [{ app: row.app, name: row.name.trim() }])),
  };
}

/** Every name the person goes by besides their own. */
export function getOtherNames(person: Pick<Person, 'nicknames' | 'socials'>): string[] {
  return toSocialRows(person).map(row => row.name);
}
