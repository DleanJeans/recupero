import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { DeadlockMatch, SyncedDeadlockMatch } from '../types/deadlock';
import { addSeenIds, addSeenMatchIds } from '../utils/deadlock-utils';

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
  /** Hero names by hero id, from the Deadlock assets API. */
  heroNames: Record<number, string>;
  /** Hero portrait file codes by hero id, from the assets API. */
  heroCodes: Record<number, string>;
  /** When the hero list was last fetched. */
  heroesFetchedAt?: number;
  /** The matches the last sync found, oldest first. */
  lastMatches: SyncedDeadlockMatch[];
  lastSyncAt?: number;
  lastError?: string;
  /** Not saved. */
  syncing: boolean;
  setAccountId: (accountId: string | undefined) => void;
  setBehaviorId: (behaviorId: string | undefined) => void;
  setSyncing: (syncing: boolean) => void;
  setHeroes: (heroes: { names: Record<number, string>; codes: Record<number, string>; at: number }) => void;
  /** Remembers a failed hero list fetch so it isn't retried on every sync. */
  markHeroesFetched: (at: number) => void;
  recordSync: (result: {
    at: number;
    newMatches?: DeadlockMatch[];
    loggedMatches?: DeadlockMatch[];
    foundMatches?: SyncedDeadlockMatch[];
    /** Ids deliberately not downloaded (older than a first sync takes): counted as seen and logged. */
    skippedIds?: number[];
    error?: string;
  }) => void;
}

export const useDeadlockStore = create<DeadlockStore>()(
  persist(
    set => ({
      seenMatchIds: [],
      loggedMatchIds: [],
      lastMatches: [],
      heroNames: {},
      heroCodes: {},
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
                lastMatches: [],
                lastSyncAt: undefined,
                lastError: undefined,
              },
        ),
      // Matches are logged per behaviour, so a new one gets the recent matches too.
      setBehaviorId: behaviorId =>
        set(state => (behaviorId === state.behaviorId ? state : { behaviorId, loggedMatchIds: [] })),
      setSyncing: syncing => set({ syncing }),
      setHeroes: ({ names, codes, at }) =>
        set(state => ({
          heroNames: { ...state.heroNames, ...names },
          heroCodes: { ...state.heroCodes, ...codes },
          heroesFetchedAt: at,
        })),
      markHeroesFetched: at => set({ heroesFetchedAt: at }),
      recordSync: ({ at, newMatches, loggedMatches, foundMatches, skippedIds, error }) =>
        set(state => ({
          lastSyncAt: error ? state.lastSyncAt : at,
          lastError: error,
          lastMatches: foundMatches ?? state.lastMatches,
          seenMatchIds: addSeenIds(
            newMatches ? addSeenMatchIds(state.seenMatchIds, newMatches) : state.seenMatchIds,
            skippedIds ?? [],
          ),
          loggedMatchIds: addSeenIds(
            loggedMatches ? addSeenMatchIds(state.loggedMatchIds, loggedMatches) : state.loggedMatchIds,
            skippedIds ?? [],
          ),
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
