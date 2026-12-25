import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** A behaviour lined up by logging another one (see `BehaviorEntry.queueNext`). */
export interface UpNextItem {
  /** `<source log id>:<behaviour id>`, so the same log can't queue it twice, on this device or another. */
  id: string;
  behaviorId: string;
  afterBehaviorId: string;
  afterLogId: string;
  queuedAt: number;
  /** When it is up; before this it shows with its time. */
  readyAt: number;
}

interface UpNextState {
  items: UpNextItem[];
  add: (items: UpNextItem[]) => void;
  remove: (ids: string[]) => void;
}

export const useUpNextStore = create<UpNextState>()(
  persist(
    set => ({
      items: [],
      add: added =>
        set(state => {
          const fresh = added.filter(item => !state.items.some(existing => existing.id === item.id));
          return fresh.length > 0 ? { items: [...state.items, ...fresh] } : state;
        }),
      remove: ids =>
        set(state =>
          state.items.some(item => ids.includes(item.id))
            ? { items: state.items.filter(item => !ids.includes(item.id)) }
            : state,
        ),
    }),
    { name: 'recupero-up-next', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
