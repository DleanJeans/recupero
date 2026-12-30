import type { SocialApp } from './person';

/** A chat name read from an app's screen or notifications, kept on this phone to fill in a person's profile. */
export interface SeenName {
  app: SocialApp;
  name: string;
  /** When it was last seen. */
  at: number;
  source: 'screen' | 'notification';
}

/** A number read from a WhatsApp contact info page. */
export interface SeenNumber {
  name: string;
  phone: string;
  at: number;
}
