import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { PlaceVisit } from '../utils/place-visit-utils';

interface PlaceVisitsState {
  visits: PlaceVisit[];
  setVisits: (visits: PlaceVisit[]) => void;
  updateVisit: (id: string, patch: Partial<PlaceVisit>) => void;
}

/** Stays at places a behaviour auto-logs, until they are logged or dropped. Only on this device: it has the geofences. */
export const usePlaceVisitsStore = create<PlaceVisitsState>()(
  persist(
    set => ({
      visits: [],
      setVisits: visits => set(state => (state.visits === visits ? state : { visits })),
      updateVisit: (id, patch) =>
        set(state => ({ visits: state.visits.map(visit => (visit.id === id ? { ...visit, ...patch } : visit)) })),
    }),
    { name: 'recupero-place-visits', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
