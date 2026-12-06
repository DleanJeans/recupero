import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { DeadlockMatch } from '../types/deadlock';
import { addSeenMatchIds } from '../utils/deadlock-utils';

/** Deadlock match auto-logging: which account to watch and which behaviour its matches are logged to.
 *  Kept out of backups: it is per device. */
export interface DeadlockStore {
  /** 32-bit Deadlock account id. Undefined = not set up. */
  accountId?: string;
  /** Behaviour each match is logged to. Undefined = matches are only used for reminders. */
  behaviorId?: string;
  /** Matches already logged or reminded about, so a deleted log isn't re-created and a reminder fires once. */
  seenMatchIds: number[];
  /** Matches already turned into logs in `behaviorId`; those seen while no behaviour was chosen are not in it. */
  loggedMatchIds: number[];
  /** How many matches the last sync found. */
  lastFoundCount?: number;
  lastSyncAt?: number;
  lastError?: string;
  /** Not saved. */
  syncing: boolean;
  setAccountId: (accountId: string | undefined) => void;
  setBehaviorId: (behaviorId: string | undefined) => void;
  setSyncing: (syncing: boolean) => void;
  recordSync: (result: {
    at: number;
    newMatches?: DeadlockMatch[];
    loggedMatches?: DeadlockMatch[];
    foundCount?: number;
    error?: string;
  }) => void;
}

export const useDeadlockStore = create<DeadlockStore>()(
  persist(
    set => ({
      seenMatchIds: [],
      loggedMatchIds: [],
      syncing: false,
      // A different account's matches are not this one's, so start over.
      setAccountId: accountId =>
        set(state =>
          state.accountId === accountId
            ? state
            : {
                accountId,
                seenMatchIds: [],
                loggedMatchIds: [],
                lastSyncAt: undefined,
                lastError: undefined,
              },
        ),
      // Matches are logged per behaviour, so a new one gets the recent matches too.
      setBehaviorId: behaviorId =>
        set(state => (behaviorId === state.behaviorId ? state : { behaviorId, loggedMatchIds: [] })),
      setSyncing: syncing => set({ syncing }),
      recordSync: ({ at, newMatches, loggedMatches, foundCount, error }) =>
        set(state => ({
          lastSyncAt: error ? state.lastSyncAt : at,
          lastError: error,
          lastFoundCount: foundCount ?? state.lastFoundCount,
          seenMatchIds: newMatches ? addSeenMatchIds(state.seenMatchIds, newMatches) : state.seenMatchIds,
          loggedMatchIds: loggedMatches ? addSeenMatchIds(state.loggedMatchIds, loggedMatches) : state.loggedMatchIds,
        })),
    }),
    {
      name: 'recupero-deadlock',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      partialize: ({ syncing: _syncing, ...rest }) => rest,
    },
  ),
);
