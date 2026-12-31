import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { ChatTime, NameKind, NameLink, NameTarget } from '../types/name-tracking';
import {
  mergeChatTimes,
  type NameAppId,
  type NameAppSwitches,
  nameKey,
  nameLinkId,
} from '../utils/name-tracking-utils';

export const NAME_TRACKING_STORAGE_KEY = 'recupero-name-tracking';
const MAX_CHAT_TIMES = 6000;

interface NameTrackingStore {
  /** Apps to read names in. All start off; each phone has its own. */
  apps: NameAppSwitches;
  setApp: (id: NameAppId, on: boolean) => void;
  /** A message sent in a chat, or a minute in it, counts as a message contact. */
  countAsContact: boolean;
  setCountAsContact: (on: boolean) => void;
  /** Names matched by hand to a person, group or sub-behavior. These sync. */
  links: NameLink[];
  /** Names never to log. Kept apart, on this phone only: no one asked for them to go anywhere. */
  ignored: NameLink[];
  /** Matches a name, or takes its match away without a target. */
  setLink: (kind: NameKind, name: string, target: NameTarget | undefined) => void;
  /** Time in chats with matched people and groups. */
  chatTimes: ChatTime[];
  addChatTimes: (times: ChatTime[]) => void;
  /** Deletes the kept time of one chat name. */
  dropChatTimes: (name: string) => void;
  /** Chat time up to here was already looked at for contacts. */
  syncedUntil: number;
  setSyncedUntil: (ts: number) => void;
}

export const useNameTrackingStore = create<NameTrackingStore>()(
  persist(
    set => ({
      apps: {},
      setApp: (id, on) => set(state => ({ apps: { ...state.apps, [id]: on } })),
      countAsContact: true,
      setCountAsContact: countAsContact => set({ countAsContact }),
      links: [],
      ignored: [],
      setLink: (kind, name, target) =>
        set(state => {
          const id = nameLinkId(kind, name);
          const links = state.links.filter(link => link.id !== id);
          const ignored = state.ignored.filter(link => link.id !== id);
          if (target) {
            const link: NameLink = { id, kind, key: nameKey(name), name: name.trim(), target };
            (target.type === 'ignored' ? ignored : links).push(link);
          }
          return { links, ignored };
        }),
      chatTimes: [],
      addChatTimes: times =>
        set(state => {
          const chatTimes = mergeChatTimes(state.chatTimes, times, MAX_CHAT_TIMES);
          return chatTimes === state.chatTimes ? state : { chatTimes };
        }),
      dropChatTimes: name =>
        set(state => ({ chatTimes: state.chatTimes.filter(time => nameKey(time.name) !== nameKey(name)) })),
      syncedUntil: 0,
      setSyncedUntil: syncedUntil => set({ syncedUntil }),
    }),
    { name: NAME_TRACKING_STORAGE_KEY, storage: createJSONStorage(() => AsyncStorage) },
  ),
);

/** Every match, the ignored names too. */
export function getAllNameLinks(): NameLink[] {
  const { links, ignored } = useNameTrackingStore.getState();
  return [...links, ...ignored];
}
