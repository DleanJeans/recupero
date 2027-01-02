import AsyncStorage from '@react-native-async-storage/async-storage';
import { v4 as uuidv4 } from 'uuid';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Part, PartDay, PartDraft, PartInput } from '../types/part';
import {
  blockingPartDraft,
  finishPartDraft,
  markPartDay,
  newPartDraft,
  removePart,
  revisitPartDraft,
} from '../utils/part-utils';

export const PARTS_STORAGE_KEY = 'recupero-parts';

interface PartsStore {
  parts: Part[];
  /** Who showed up, one record per day. */
  days: PartDay[];
  /** Meetings that were paused. They stay on this device. */
  drafts: PartDraft[];
  addPart: (input: PartInput) => string;
  updatePart: (id: string, input: Partial<PartInput>) => void;
  deletePart: (id: string) => void;
  /** Starts a meeting with a new part, or with one on the map. Returns the draft's id. */
  startMeeting: (partId?: string) => string;
  /** Starts a meeting with the part that stands in front; the first meeting waits. Returns the new draft's id. */
  meetBlockingPart: (draftId: string) => string;
  updateDraft: (id: string, values: Partial<PartDraft>) => void;
  dropDraft: (id: string) => void;
  /** Puts the part of a meeting on the map, seen on `date`. Returns its id. */
  finishMeeting: (draftId: string, date: string) => string | undefined;
  /** Marks parts as there on `date`: part id to what it feels. */
  markSeen: (date: string, seen: Record<string, string>) => void;
}

/** The person's parts (Internal Family Systems) and when each one showed up. */
export const usePartsStore = create<PartsStore>()(
  persist(
    (set, get) => ({
      parts: [],
      days: [],
      drafts: [],
      addPart: input => {
        const id = uuidv4();
        set(state => ({ parts: [...state.parts, { ...input, id, sits: 0, createdAt: Date.now() }] }));
        return id;
      },
      updatePart: (id, input) =>
        set(state => ({ parts: state.parts.map(part => (part.id === id ? { ...part, ...input } : part)) })),
      deletePart: id =>
        set(state => ({
          parts: removePart(state.parts, id),
          drafts: state.drafts.filter(draft => draft.partId !== id),
        })),
      startMeeting: partId => {
        const id = uuidv4();
        const part = partId ? get().parts.find(one => one.id === partId) : undefined;
        const draft = part ? revisitPartDraft(id, part, Date.now()) : newPartDraft(id, Date.now());
        // One that never got past its first question isn't worth keeping, nor an older visit to the same part
        set(state => ({
          drafts: [...state.drafts.filter(one => one.step > 0 && (!part || one.partId !== part.id)), draft],
        }));
        return id;
      },
      meetBlockingPart: draftId => {
        const id = uuidv4();
        const toward = get().drafts.find(draft => draft.id === draftId)?.toward ?? '';
        get().updateDraft(draftId, { blocked: false, toward: '' });
        set(state => ({ drafts: [...state.drafts, blockingPartDraft(id, toward, Date.now() + 1)] }));
        return id;
      },
      updateDraft: (id, values) =>
        set(state => ({
          drafts: state.drafts.map(draft => (draft.id === id ? { ...draft, ...values, updatedAt: Date.now() } : draft)),
        })),
      dropDraft: id => set(state => ({ drafts: state.drafts.filter(draft => draft.id !== id) })),
      finishMeeting: (draftId, date) => {
        const draft = get().drafts.find(one => one.id === draftId);
        if (!draft) return undefined;
        const { parts, partId } = finishPartDraft(get().parts, draft, { part: uuidv4(), exile: uuidv4() }, Date.now());
        set(state => ({
          parts,
          days: markPartDay(state.days, date, { [partId]: '' }),
          drafts: state.drafts.filter(one => one.id !== draftId),
        }));
        return partId;
      },
      markSeen: (date, seen) =>
        set(state => (Object.keys(seen).length ? { days: markPartDay(state.days, date, seen) } : state)),
    }),
    {
      name: PARTS_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
    },
  ),
);
