import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { type LevelSeen, type LevelUpEvent, mergeLevelUpEvents, stampLevelTimes } from '../utils/level-up-utils';

interface LevelUpStore {
  /** Last seen level and XP per behavior, kept across restarts so level-ups made while closed are caught. */
  seen: Record<string, LevelSeen>;
  setSeen: (seen: Record<string, LevelSeen>) => void;
  /**
   * Level per behavior as last seen on any device. The only part that syncs (the rest stays on this device), so a
   * rank up shown on one device isn't shown again on another.
   */
  levels: Record<string, number>;
  /** When each synced level last went up or down, so the newer of two devices' levels wins. Syncs too. */
  levelTimes: Record<string, number>;
  setLevels: (levels: Record<string, number>) => void;
  /** Wake-up bonus settings `seen` was saved under. A change re-bases levels instead of celebrating them. */
  wakeRuleKey?: string;
  setWakeRuleKey: (key: string) => void;
  /** Level-ups waiting for the dialog; the first one is on screen while `showing`. */
  queue: LevelUpEvent[];
  /** Dialog on screen. Not persisted. */
  showing: boolean;
  /** Sample from Settings: plays on a real behavior without touching the queue. Not persisted. */
  preview: LevelUpEvent | null;
  enqueue: (events: LevelUpEvent[]) => void;
  setShowing: (showing: boolean) => void;
  /** Close the dialog on screen and move to the next level-up (if any). */
  next: () => void;
  showPreview: (event: LevelUpEvent) => void;
}

export const useLevelUpStore = create<LevelUpStore>()(
  persist(
    set => ({
      seen: {},
      setSeen: seen => set({ seen }),
      levels: {},
      levelTimes: {},
      setLevels: levels =>
        set(state => ({ levels, levelTimes: stampLevelTimes(state.levels, levels, state.levelTimes, Date.now()) })),
      setWakeRuleKey: wakeRuleKey => set({ wakeRuleKey }),
      queue: [],
      showing: false,
      preview: null,
      enqueue: events =>
        set(state => ({ queue: mergeLevelUpEvents(state.queue, events, state.showing && !state.preview) })),
      setShowing: showing => set({ showing }),
      next: () =>
        set(state =>
          state.preview ? { preview: null, showing: false } : { queue: state.queue.slice(1), showing: false },
        ),
      showPreview: event => set({ preview: event }),
    }),
    {
      name: 'recupero-level-up',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: state => ({
        seen: state.seen,
        levels: state.levels,
        levelTimes: state.levelTimes,
        queue: state.queue,
        wakeRuleKey: state.wakeRuleKey,
      }),
    },
  ),
);
