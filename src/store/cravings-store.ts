import AsyncStorage from '@react-native-async-storage/async-storage';
import { v4 as uuidv4 } from 'uuid';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { CravingLog, CravingOutcome, UrgeLevel } from '../types/craving';
import type { CueRef } from '../types/cue';
import type { CopingUrge, CravingsView, UrgeCheckIn } from '../types/urge';
import { DEFAULT_RIDE_MS } from '../utils/craving-utils';
import { createCopingUrge } from '../utils/urge-utils';

/** Check-ins kept across all urges (oldest dropped first). */
const MAX_URGE_CHECK_INS = 2000;

export interface CravingsStore {
  cravings: CravingLog[];
  /** Alternatives the user picked for each craved behaviour ("Instead, try…"), by behaviour id. */
  alternatives: Record<string, string[]>;
  startCraving: (behaviorId: string, cues?: CueRef[]) => string;
  rateUrge: (id: string, level: UrgeLevel) => void;
  setCravingCues: (id: string, cues: CueRef[]) => void;
  endCraving: (id: string, outcome: CravingOutcome, redirectBehaviorId?: string) => void;
  discardCraving: (id: string) => void;
  /** Fixes a craving's times or outcome afterwards (e.g. a mis-tapped outcome, or a start entered late). */
  updateCraving: (id: string, patch: Partial<Pick<CravingLog, 'startedAt' | 'endedAt' | 'outcome'>>) => void;
  setAlternatives: (behaviorId: string, alternativeIds: string[]) => void;
  /** Coping behaviours shown as rising urge bars on the Cravings tab, in the order added. */
  urges: CopingUrge[];
  /** Cravings tab layout: one board, or urges grouped under the need they cope for. */
  view: CravingsView;
  addUrges: (behaviorIds: string[]) => void;
  updateUrge: (behaviorId: string, patch: Partial<Omit<CopingUrge, 'behaviorId' | 'addedAt'>>) => void;
  removeUrge: (behaviorId: string) => void;
  /** How strong each urge felt when the user said so; the urge's rate learns from them. */
  urgeCheckIns: UrgeCheckIn[];
  checkInUrge: (behaviorId: string, level: number) => void;
  removeUrgeCheckIn: (id: string) => void;
  /** Sets the 0-100% time by hand (learning goes on from it), or back to auto with undefined. */
  setUrgeFullIn: (behaviorId: string, hours: number | undefined) => void;
  setView: (view: CravingsView) => void;
}

export const useCravingsStore = create<CravingsStore>()(
  persist(
    set => ({
      cravings: [],
      alternatives: {},
      urges: [],
      urgeCheckIns: [],
      view: 'board',
      addUrges: behaviorIds =>
        set(state => {
          const known = new Set(state.urges.map(urge => urge.behaviorId));
          const now = Date.now();
          const added = behaviorIds.filter(id => !known.has(id)).map(id => createCopingUrge(id, now));
          return added.length ? { urges: [...state.urges, ...added] } : {};
        }),
      updateUrge: (behaviorId, patch) =>
        set(state => ({
          urges: state.urges.map(urge => (urge.behaviorId === behaviorId ? { ...urge, ...patch } : urge)),
        })),
      removeUrge: behaviorId => set(state => ({ urges: state.urges.filter(urge => urge.behaviorId !== behaviorId) })),
      checkInUrge: (behaviorId, level) =>
        set(state => ({
          urgeCheckIns: [
            ...state.urgeCheckIns,
            { id: uuidv4(), behaviorId, ts: Date.now(), level: Math.min(100, Math.max(0, Math.round(level))) },
          ].slice(-MAX_URGE_CHECK_INS),
        })),
      removeUrgeCheckIn: id => set(state => ({ urgeCheckIns: state.urgeCheckIns.filter(entry => entry.id !== id) })),
      setUrgeFullIn: (behaviorId, hours) =>
        set(state => ({
          urges: state.urges.map(urge =>
            urge.behaviorId === behaviorId
              ? { ...urge, fullInHours: hours, fullInSetAt: hours == null ? undefined : Date.now() }
              : urge,
          ),
        })),
      setView: view => set({ view }),
      startCraving: (behaviorId, cues) => {
        const id = uuidv4();
        set(state => ({
          cravings: [
            ...state.cravings,
            {
              id,
              behaviorId,
              startedAt: Date.now(),
              rideMs: DEFAULT_RIDE_MS,
              ratings: [],
              cues: cues?.length ? cues : undefined,
            },
          ],
        }));
        return id;
      },
      rateUrge: (id, level) =>
        set(state => ({
          cravings: state.cravings.map(craving =>
            craving.id === id ? { ...craving, ratings: [...craving.ratings, { ts: Date.now(), level }] } : craving,
          ),
        })),
      setCravingCues: (id, cues) =>
        set(state => ({
          cravings: state.cravings.map(craving =>
            craving.id === id ? { ...craving, cues: cues.length ? cues : undefined } : craving,
          ),
        })),
      endCraving: (id, outcome, redirectBehaviorId) =>
        set(state => ({
          cravings: state.cravings.map(craving =>
            craving.id === id
              ? {
                  ...craving,
                  outcome,
                  endedAt: Date.now(),
                  redirectBehaviorId: outcome === 'redirected' ? redirectBehaviorId : undefined,
                }
              : craving,
          ),
        })),
      updateCraving: (id, patch) =>
        set(state => ({
          cravings: state.cravings.map(craving => {
            if (craving.id !== id) return craving;
            const next = { ...craving, ...patch };
            // Only a redirected craving keeps the alternative it was redirected to.
            if (next.outcome !== 'redirected') next.redirectBehaviorId = undefined;
            return next;
          }),
        })),
      discardCraving: id => set(state => ({ cravings: state.cravings.filter(craving => craving.id !== id) })),
      setAlternatives: (behaviorId, alternativeIds) =>
        set(state => {
          const alternatives = { ...state.alternatives };
          if (alternativeIds.length) alternatives[behaviorId] = alternativeIds;
          else delete alternatives[behaviorId];
          return { alternatives };
        }),
    }),
    {
      name: 'recupero-cravings',
      storage: createJSONStorage(() => AsyncStorage),
      version: 3,
      migrate: persistedState => {
        const state = persistedState as Partial<CravingsStore>;
        return {
          ...state,
          cravings: state.cravings ?? [],
          alternatives: state.alternatives ?? {},
          urges: state.urges ?? [],
          urgeCheckIns: state.urgeCheckIns ?? [],
          view: state.view ?? 'board',
        } as CravingsStore;
      },
    },
  ),
);
