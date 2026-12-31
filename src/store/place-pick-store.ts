import { create } from 'zustand';
import type { GeoPoint } from '../utils/geofence-utils';

/** Why a person's page opened the Places screen. */
export interface PlacePickRequest {
  /** 'add' a new place or 'choose' a saved one for this person; 'view' just shows their place. */
  mode: 'add' | 'choose' | 'view';
  personName: string;
  /** The page is your own profile, so Places says "you". */
  me?: boolean;
  /** The place to show ('view'). */
  placeId?: string;
  /** The person page that asked (its route key), so only that page takes the pick. */
  token: string;
  /** From an address saved on the person before places were linked. */
  point?: GeoPoint;
  address?: string;
}

interface PlacePickState {
  /** Read by the Places screen as it opens. */
  request: PlacePickRequest | null;
  /** The place chosen for a person, waiting for their page to take it. */
  picked: { token: string; placeId: string } | null;
  ask: (request: PlacePickRequest) => void;
  clearRequest: () => void;
  setPicked: (picked: PlacePickState['picked']) => void;
}

/** Hands a place from the Places screen back to the person's page. Not persisted. */
export const usePlacePickStore = create<PlacePickState>(set => ({
  request: null,
  picked: null,
  ask: request => set({ request, picked: null }),
  clearRequest: () => set({ request: null }),
  setPicked: picked => set({ picked }),
}));
