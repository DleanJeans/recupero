import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { SyncedImage } from '../utils/synced-image-utils';

interface SyncedImagesStore {
  /** Copies of phone-only icon pictures (app icons, pictures with their background replaced), for the web and iPhone */
  images: SyncedImage[];
  setImages: (images: SyncedImage[]) => void;
}

export const useSyncedImagesStore = create<SyncedImagesStore>()(
  persist(
    set => ({
      images: [],
      setImages: images => set({ images }),
    }),
    {
      name: 'recupero-synced-images',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      partialize: state => ({ images: state.images }),
    },
  ),
);
