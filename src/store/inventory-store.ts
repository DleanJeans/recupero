import AsyncStorage from '@react-native-async-storage/async-storage';
import { v4 as uuidv4 } from 'uuid';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { InventoryChange, InventoryItem } from '../types/inventory';

export const INVENTORY_STORAGE_KEY = 'recupero-inventory';

/** Changing how much a log uses again within this time replaces the last change, so stepping a number adds one. */
const USE_EDIT_MS = 10 * 60_000;

export type InventoryItemInput = Omit<InventoryItem, 'id' | 'createdAt' | 'lastBuyTaskId'>;

export interface InventoryStore {
  items: InventoryItem[];
  changes: InventoryChange[];
  /** Adds an item with `left` of it at home now. Returns its id. */
  addItem: (input: InventoryItemInput, left: number) => string;
  updateItem: (itemId: string, patch: Partial<InventoryItemInput>) => void;
  removeItem: (itemId: string) => void;
  /** Adds `amount`; `replaced` = the old one was gone, so only the new amount is left. Returns the change's id. */
  restock: (itemId: string, amount: number, replaced: boolean) => string;
  /** Sets what is really left. Returns the change's id. */
  setLeft: (itemId: string, amount: number) => string;
  /** Takes back a restock or a count. */
  removeChange: (changeId: string) => void;
  markBuyTasks: (taskIdByItem: Record<string, string>) => void;
}

export const useInventoryStore = create<InventoryStore>()(
  persist(
    set => {
      const addChange = (change: Omit<InventoryChange, 'id' | 'ts'>) => {
        const id = uuidv4();
        set(state => ({ changes: [...state.changes, { ...change, id, ts: Date.now() }] }));
        return id;
      };
      return {
        items: [],
        changes: [],
        addItem: (input, left) => {
          const id = uuidv4();
          const now = Date.now();
          const changes: InventoryChange[] = [{ id: uuidv4(), itemId: id, ts: now, kind: 'set', amount: left }];
          if (input.behaviorId) {
            changes.push({
              id: uuidv4(),
              itemId: id,
              ts: now,
              kind: 'use',
              amount: input.perLog,
              behaviorId: input.behaviorId,
            });
          }
          set(state => ({
            items: [...state.items, { ...input, id, createdAt: now }],
            changes: [...state.changes, ...changes],
          }));
          return id;
        },
        updateItem: (itemId, patch) =>
          set(state => {
            const item = state.items.find(candidate => candidate.id === itemId);
            if (!item) return state;
            const next = { ...item, ...patch };
            const items = state.items.map(candidate => (candidate.id === itemId ? next : candidate));
            if (next.behaviorId === item.behaviorId && next.perLog === item.perLog) return { items };
            const now = Date.now();
            const last = state.changes.filter(change => change.itemId === itemId).at(-1);
            const replaces =
              last?.kind === 'use' &&
              last.behaviorId === next.behaviorId &&
              last.ts > item.createdAt &&
              now - last.ts < USE_EDIT_MS;
            const change: InventoryChange = {
              id: replaces ? last.id : uuidv4(),
              itemId,
              ts: replaces ? last.ts : now,
              kind: 'use',
              amount: next.perLog,
              behaviorId: next.behaviorId,
            };
            return {
              items,
              changes: replaces
                ? state.changes.map(candidate => (candidate.id === change.id ? change : candidate))
                : [...state.changes, change],
            };
          }),
        removeItem: itemId =>
          set(state => ({
            items: state.items.filter(item => item.id !== itemId),
            changes: state.changes.filter(change => change.itemId !== itemId),
          })),
        restock: (itemId, amount, replaced) =>
          addChange({ itemId, kind: 'restock', amount, ...(replaced ? { replaced: true as const } : {}) }),
        setLeft: (itemId, amount) => addChange({ itemId, kind: 'set', amount }),
        removeChange: changeId => set(state => ({ changes: state.changes.filter(change => change.id !== changeId) })),
        markBuyTasks: taskIdByItem =>
          set(state => ({
            items: state.items.map(item =>
              taskIdByItem[item.id] ? { ...item, lastBuyTaskId: taskIdByItem[item.id] } : item,
            ),
          })),
      };
    },
    {
      name: INVENTORY_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      merge: (persisted, current) => {
        const state = persisted as Partial<InventoryStore> | undefined;
        return { ...current, ...state, items: state?.items ?? [], changes: state?.changes ?? [] };
      },
    },
  ),
);
