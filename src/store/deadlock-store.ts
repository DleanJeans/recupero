import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { DeadlockMatch, SyncedDeadlockAccount, SyncedDeadlockMatch } from '../types/deadlock';
import { addSeenIds, addSeenMatchIds } from '../utils/deadlock-utils';

/** Deadlock match auto-logging: which account to watch and which behaviour its matches are logged to.
 *  Kept out of backups and Cloud sync: it is per device. Only the account id travels, through the settings
 *  store (use-deadlock-account-sync.ts). */
export interface DeadlockStore {
  /** 32-bit Deadlock account id. Undefined = not set up. */
  accountId?: string;
  /** When the account was last set or removed, to tell which device's is newer. */
  accountAt?: number;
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
  /** Takes the account another device set or removed. */
  adoptAccount: (account: SyncedDeadlockAccount) => void;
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

/** A different account's matches are not this one's, so start over. */
const switchAccount = (state: DeadlockStore, accountId: string | undefined, accountAt: number) =>
  state.accountId === accountId
    ? { accountAt }
    : {
        accountId,
        accountAt,
        seenMatchIds: [],
        loggedMatchIds: [],
        lastMatches: [],
        lastSyncAt: undefined,
        lastError: undefined,
      };

export const useDeadlockStore = create<DeadlockStore>()(
  persist(
    set => ({
      seenMatchIds: [],
      loggedMatchIds: [],
      lastMatches: [],
      heroNames: {},
      heroCodes: {},
      syncing: false,
      setAccountId: accountId =>
        set(state => (state.accountId === accountId ? state : switchAccount(state, accountId, Date.now()))),
      adoptAccount: ({ id, at }) => set(state => switchAccount(state, id || undefined, at)),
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
