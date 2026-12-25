import AsyncStorage from '@react-native-async-storage/async-storage';
import { v4 as uuidv4 } from 'uuid';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type {
  BodySensationId,
  BodySensationLog,
  Cue,
  CueActivityEvent,
  CueActivityInput,
  CueInput,
  CueOption,
  MoodId,
  MoodLog,
  RemovedPlace,
  SavedPlace,
  SavedPlaceInput,
} from '../types/cue';
import { trackEvent } from '../utils/analytics';

/** Enough for every deleted place the saved position history can still mention. */
const MAX_REMOVED_PLACES = 100;

export interface CuesStore {
  cues: Cue[];
  places: SavedPlace[];
  /** Places you deleted, only used to work out past sunlight. */
  removedPlaces: RemovedPlace[];
  moodLogs: MoodLog[];
  bodyLogs: BodySensationLog[];
  activity: CueActivityEvent[];
  /** Moods the user added on top of the built-in ones. */
  customMoods: CueOption[];
  /** Body sensations the user added on top of the built-in ones. */
  customSensations: CueOption[];
  addCue: (cue: CueInput) => string;
  updateCue: (id: string, updates: Partial<CueInput>) => void;
  removeCue: (id: string) => void;
  toggleCue: (id: string) => void;
  removeBehaviorReferences: (behaviorId: string) => void;
  addPlace: (place: SavedPlaceInput) => string;
  updatePlace: (id: string, updates: Partial<SavedPlaceInput>) => void;
  removePlace: (id: string) => void;
  logMood: (mood: MoodId, note?: string) => string;
  updateMoodNote: (id: string, note?: string) => void;
  /** Undoes a mood log (and its activity entry). */
  removeMoodLog: (id: string) => void;
  logBodySensation: (sensation: BodySensationId, note?: string) => string;
  /** Logs several moods as one check-in: they share one timestamp. Returns the new log ids. */
  logMoods: (moods: MoodId[]) => string[];
  /** Logs several body sensations as one check-in: they share one timestamp. Returns the new log ids. */
  logBodySensations: (sensations: BodySensationId[], ts?: number) => string[];
  /** Moves a body log (and its activity entry) to a new start time. */
  updateBodyLogTime: (id: string, ts: number) => void;
  updateBodyNote: (id: string, note?: string) => void;
  /** Undoes a body sensation log (and its activity entry). */
  removeBodyLog: (id: string) => void;
  addActivityEvent: (event: CueActivityInput) => string;
  addCustomMood: (option: Omit<CueOption, 'id'>) => string;
  addCustomSensation: (option: Omit<CueOption, 'id'>) => string;
}

export const useCuesStore = create<CuesStore>()(
  persist(
    set => ({
      cues: [],
      places: [],
      removedPlaces: [],
      moodLogs: [],
      bodyLogs: [],
      activity: [],
      customMoods: [],
      customSensations: [],
      addCue: cue => {
        const id = uuidv4();
        set(state => ({ cues: [...state.cues, { ...cue, id }] }));
        return id;
      },
      updateCue: (id, updates) =>
        set(state => ({
          cues: state.cues.map(cue => (cue.id === id ? { ...cue, ...updates } : cue)),
        })),
      removeCue: id => set(state => ({ cues: state.cues.filter(cue => cue.id !== id) })),
      toggleCue: id =>
        set(state => ({
          cues: state.cues.map(cue => (cue.id === id ? { ...cue, enabled: !cue.enabled } : cue)),
        })),
      removeBehaviorReferences: behaviorId =>
        set(state => ({
          cues: state.cues.map(cue => {
            const triggers = [cue.trigger, ...(cue.conditions ?? [])];
            const referencesBehavior =
              cue.behaviorIds.includes(behaviorId) ||
              triggers.some(
                trigger =>
                  (trigger.type === 'habit' ||
                    (trigger.type === 'time' && trigger.mode === 'auto' && trigger.pattern === 'afterBehavior')) &&
                  trigger.behaviorId === behaviorId,
              );
            return referencesBehavior ? { ...cue, enabled: false } : cue;
          }),
        })),
      addPlace: place => {
        const id = uuidv4();
        set(state => ({
          places: [
            ...state.places.map(saved => (place.isHome ? { ...saved, isHome: false } : saved)),
            { ...place, id },
          ],
        }));
        return id;
      },
      updatePlace: (id, updates) =>
        set(state => ({
          places: state.places.map(place => {
            if (place.id === id) return { ...place, ...updates };
            return updates.isHome ? { ...place, isHome: false } : place;
          }),
        })),
      removePlace: id =>
        set(state => ({
          places: state.places.filter(place => place.id !== id),
          removedPlaces: [
            ...state.removedPlaces.filter(place => place.id !== id),
            ...state.places.filter(place => place.id === id).map(place => ({ ...place, removedAt: Date.now() })),
          ].slice(-MAX_REMOVED_PLACES),
          cues: state.cues.map(cue => {
            const triggers = [cue.trigger, ...(cue.conditions ?? [])];
            const referencesPlace = triggers.some(trigger => trigger.type === 'location' && trigger.placeId === id);
            return referencesPlace ? { ...cue, enabled: false } : cue;
          }),
        })),
      logMood: (mood, note) => {
        trackEvent('mood_logged', { count: 1 });
        const id = uuidv4();
        const ts = Date.now();
        const activityId = uuidv4();
        set(state => ({
          moodLogs: [...state.moodLogs, { id, mood, note: note?.trim() || undefined, ts }],
          activity: [...state.activity, { id: activityId, kind: 'mood', mood, ts }],
        }));
        return id;
      },
      updateMoodNote: (id, note) =>
        set(state => ({
          moodLogs: state.moodLogs.map(log => (log.id === id ? { ...log, note: note?.trim() || undefined } : log)),
        })),
      removeMoodLog: id =>
        set(state => {
          const log = state.moodLogs.find(item => item.id === id);
          if (!log) return state;
          return {
            moodLogs: state.moodLogs.filter(item => item.id !== id),
            activity: state.activity.filter(event => !(event.kind === 'mood' && event.ts === log.ts)),
          };
        }),
      logMoods: moods => {
        if (moods.length > 0) trackEvent('mood_logged', { count: moods.length });
        const ts = Date.now();
        const ids = moods.map(() => uuidv4());
        set(state => ({
          moodLogs: [...state.moodLogs, ...moods.map((mood, index) => ({ id: ids[index], mood, ts }))],
          activity: [...state.activity, ...moods.map(mood => ({ id: uuidv4(), kind: 'mood' as const, mood, ts }))],
        }));
        return ids;
      },
      logBodySensations: (sensations, startTs) => {
        const ts = startTs ?? Date.now();
        const ids = sensations.map(() => uuidv4());
        set(state => ({
          bodyLogs: [...state.bodyLogs, ...sensations.map((sensation, index) => ({ id: ids[index], sensation, ts }))],
          activity: [
            ...state.activity,
            ...sensations.map(sensation => ({ id: uuidv4(), kind: 'body' as const, sensation, ts })),
          ],
        }));
        return ids;
      },
      logBodySensation: (sensation, note) => {
        const id = uuidv4();
        const ts = Date.now();
        const activityId = uuidv4();
        set(state => ({
          bodyLogs: [...state.bodyLogs, { id, sensation, note: note?.trim() || undefined, ts }],
          activity: [...state.activity, { id: activityId, kind: 'body', sensation, ts }],
        }));
        return id;
      },
      updateBodyLogTime: (id, ts) =>
        set(state => {
          const log = state.bodyLogs.find(item => item.id === id);
          if (!log) return state;
          return {
            bodyLogs: state.bodyLogs.map(item => (item.id === id ? { ...item, ts } : item)),
            activity: state.activity.map(event =>
              event.kind === 'body' && event.ts === log.ts && event.sensation === log.sensation
                ? { ...event, ts }
                : event,
            ),
          };
        }),
      updateBodyNote: (id, note) =>
        set(state => ({
          bodyLogs: state.bodyLogs.map(log => (log.id === id ? { ...log, note: note?.trim() || undefined } : log)),
        })),
      removeBodyLog: id =>
        set(state => {
          const log = state.bodyLogs.find(item => item.id === id);
          if (!log) return state;
          return {
            bodyLogs: state.bodyLogs.filter(item => item.id !== id),
            activity: state.activity.filter(event => !(event.kind === 'body' && event.ts === log.ts)),
          };
        }),
      addActivityEvent: event => {
        const id = uuidv4();
        set(state => ({
          activity: [...state.activity, { ...event, id, ts: event.ts ?? Date.now() }],
        }));
        return id;
      },
      addCustomMood: option => {
        const id = uuidv4();
        set(state => ({ customMoods: [...state.customMoods, { ...option, id }] }));
        return id;
      },
      addCustomSensation: option => {
        const id = uuidv4();
        set(state => ({ customSensations: [...state.customSensations, { ...option, id }] }));
        return id;
      },
    }),
    {
      name: 'recupero-cues',
      storage: createJSONStorage(() => AsyncStorage),
      version: 2,
      migrate: (persistedState, version) => {
        const state = persistedState as Partial<CuesStore>;
        // v1 → v2: push was a disabled toggle before reminders could fire, so turn it on for existing reminders.
        const cues = (state.cues ?? []).map(cue => (version < 2 ? { ...cue, notify: { push: true } } : cue));
        return {
          ...state,
          cues,
          places: state.places ?? [],
          removedPlaces: state.removedPlaces ?? [],
          moodLogs: state.moodLogs ?? [],
          bodyLogs: state.bodyLogs ?? [],
          activity: state.activity ?? [],
          customMoods: state.customMoods ?? [],
          customSensations: state.customSensations ?? [],
        } as CuesStore;
      },
    },
  ),
);
