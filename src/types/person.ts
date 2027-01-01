export type ContactKind = 'in-person' | 'call' | 'message';

export type SocialApp =
  | 'whatsapp'
  | 'messenger'
  | 'instagram'
  | 'telegram'
  | 'zalo'
  | 'tiktok'
  | 'discord'
  | 'snapchat'
  | 'linkedin';

/** The name someone goes by on one app. */
export interface SocialName {
  app: SocialApp;
  name: string;
}

export interface Person {
  id: string;
  name: string;
  emoji: string;
  /** Nicknames this person goes by, comma separated. Used to match chat notifications. */
  nicknames: string;
  /** Names on social apps. Missing on people saved before them. */
  socials?: SocialName[];
  phone: string;
  /** "MM-DD" or "YYYY-MM-DD". Empty when unknown. */
  birthday: string;
  /** As typed or picked, e.g. "Vietnamese". Missing on people saved before it. */
  nationality?: string;
  /** They have died: shown in black and white on the map and left out of who to keep in touch with. */
  deceased?: boolean;
  /** The day they died, written like a birthday. Empty when unknown. */
  deathDate?: string;
  /** Typed before places were linked: kept until it becomes a place. */
  address: string;
  /** The saved place where they live. */
  placeId?: string;
  /** Pin on the map for the address, when picked. */
  lat?: number;
  lng?: number;
  /** Free notes: likes, dislikes, gift ideas, food allergies... */
  preferences: string;
  /** Days without contact after which this person turns red. */
  nudgeDays: number;
  createdAt: number;
}

export interface PersonContact {
  id: string;
  personId: string;
  /** When the contact ended (the "last contact" time). */
  ts: number;
  /** When it started, when it was logged with a start time. */
  startTs?: number;
  kind: ContactKind;
  /** `screen`: a message sent in their chat, or a minute or more with it open (REC-102). */
  source: 'manual' | 'notification' | 'screen';
}

/** A running "we are talking" timer, started from a person's dialog. Logged as a contact when stopped. */
export interface ContactTimer {
  personId: string;
  kind: ContactKind;
  startTs: number;
}

/** How two people are linked. "parent", "grandparent" and "aunt-uncle" mean personA is that to personB. */
export type TieKind =
  | 'parent'
  | 'partner'
  | 'ex-partner'
  | 'sibling'
  | 'step-sibling'
  | 'grandparent'
  | 'aunt-uncle'
  | 'cousin'
  | 'in-law'
  | 'relative'
  | 'friend'
  | 'other';

/** How two people get along, drawn as a line on the people map. Either side can be "me" (you). */
export interface PersonTie {
  id: string;
  aId: string;
  bId: string;
  kind: TieKind;
  /** How A feels about B, from -2 (bad) to 2 (great). */
  feeling: number;
  /** How B feels about A, only when it differs (the line is split in two colours). */
  feelingBack?: number;
  /** 1 weak, 2 medium, 3 strong. */
  strength: number;
  /** For a tie with you: the strength was set by hand instead of following how often you talk. */
  strengthByHand?: boolean;
  createdAt: number;
}

/** A named group of people: a family or a circle of friends. */
export interface PersonGroup {
  id: string;
  name: string;
  emoji: string;
  kind: 'family' | 'friends';
  /** Your own family: drawn as the family tree you are part of. */
  mine?: boolean;
  memberIds: string[];
  createdAt: number;
}
