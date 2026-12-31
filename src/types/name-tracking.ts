/** A chat app names people and groups; a Claude app names projects and channels. */
export type NameKind = 'chat' | 'project';

/** A name seen at the top of an app's screen, from then on. An empty name is a screen without one. */
export interface NameMark {
  timestamp: number;
  packageName: string;
  name: string;
  /** WhatsApp says the chat is a group. */
  group?: boolean;
  /** The name is a code from thread titles ("REC" of "REC-12: Fix it"). */
  code?: boolean;
}

/** A message sent in a chat. What it said is never read. */
export type SentMark = Pick<NameMark, 'timestamp' | 'packageName' | 'name' | 'group'>;

/** Time spent with one name on screen. */
export interface NameSession {
  packageName: string;
  name: string;
  start: number;
  end: number;
  group?: boolean;
  code?: boolean;
  /** A moment instead of time: a message was sent in this chat. */
  sent?: boolean;
}

/** What a name stands for. `sub` holds the ids of the same sub-behavior under each behaviour that tracks a Claude app. */
export type NameTarget =
  | { type: 'person'; personId: string }
  | { type: 'group' }
  | { type: 'sub'; subIds: string[] }
  | { type: 'ignored' };

/** A name matched by hand. */
export interface NameLink {
  /** `${kind}:${key}` */
  id: string;
  kind: NameKind;
  /** The name as nameKey() writes it. */
  key: string;
  name: string;
  target: NameTarget;
}

/** Time in a chat with a matched person or group. */
export interface ChatTime {
  id: string;
  packageName: string;
  name: string;
  start: number;
  end: number;
  /** Set for a group chat. */
  group?: boolean;
}
