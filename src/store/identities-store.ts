import AsyncStorage from '@react-native-async-storage/async-storage';
import { v4 as uuidv4 } from 'uuid';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Identity, IdentityInput } from '../types/identity';

export const IDENTITIES_STORAGE_KEY = 'recupero-identities';

interface IdentitiesStore {
  identities: Identity[];
  addIdentity: (input: IdentityInput) => string;
  updateIdentity: (id: string, input: Partial<IdentityInput>) => void;
  removeIdentity: (id: string) => void;
}

/** The identities only. Their votes are counted from the logs (identity-utils), so nothing can get out of step. */
export const useIdentitiesStore = create<IdentitiesStore>()(
  persist(
    set => ({
      identities: [],
      addIdentity: input => {
        const id = uuidv4();
        set(state => ({ identities: [...state.identities, { ...input, id, createdAt: Date.now() }] }));
        return id;
      },
      updateIdentity: (id, input) =>
        set(state => ({
          identities: state.identities.map(identity => (identity.id === id ? { ...identity, ...input } : identity)),
        })),
      removeIdentity: id => set(state => ({ identities: state.identities.filter(identity => identity.id !== id) })),
    }),
    {
      name: IDENTITIES_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
    },
  ),
);
