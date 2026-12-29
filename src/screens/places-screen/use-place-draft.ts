import { useCallback, useEffect, useRef, useState } from 'react';
import type { SavedPlace } from '../../types/cue';
import { getPlaceEmoji } from '../../utils/cue-utils';
import { formSnapshot } from '../../utils/discard-guard-utils';
import { type GeoPoint, NEW_PLACE_RADIUS_M } from '../../utils/geofence-utils';
import { addressOfPoint } from '../../utils/place-search';
import type { PlaceDraft } from './types';

/** Wait for the map to stop sliding before looking up the address under the pin. */
const LOOKUP_DELAY_MS = 700;

/** The place being added or moved, with its address following the pin. */
export function usePlaceDraft() {
  const [draft, setDraft] = useState<PlaceDraft | null>(null);
  /** The draft as it was opened. */
  const [opened, setOpened] = useState<PlaceDraft | null>(null);
  const lookup = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Latest pin spot asked about; older answers are ignored. */
  const request = useRef(0);

  const forgetLookup = useCallback(() => {
    clearTimeout(lookup.current);
    request.current++;
  }, []);
  useEffect(() => forgetLookup, [forgetLookup]);

  const findAddress = useCallback(
    (point: GeoPoint) => {
      forgetLookup();
      const id = request.current;
      lookup.current = setTimeout(async () => {
        const address = await addressOfPoint(point).catch(() => null);
        if (address && id === request.current) setDraft(current => current && { ...current, address });
      }, LOOKUP_DELAY_MS);
    },
    [forgetLookup],
  );

  const open = useCallback(
    (next: PlaceDraft) => {
      forgetLookup();
      setOpened(next);
      setDraft(next);
    },
    [forgetLookup],
  );

  const startNew = useCallback(
    (point: GeoPoint, name = '', address = '') => {
      open({ name, emoji: '📍', address, radiusM: NEW_PLACE_RADIUS_M, isHome: false, point });
      if (!address) findAddress(point);
    },
    [findAddress, open],
  );

  const startEdit = useCallback(
    (place: SavedPlace) => {
      open({
        id: place.id,
        name: place.name,
        emoji: getPlaceEmoji(place),
        address: place.address ?? '',
        radiusM: place.radiusM,
        isHome: place.isHome,
        point: { lat: place.lat, lng: place.lng },
      });
    },
    [open],
  );

  const change = useCallback((changes: Partial<PlaceDraft>) => {
    setDraft(current => current && { ...current, ...changes });
  }, []);

  /** The pin was moved by sliding the map. */
  const move = useCallback(
    (point: GeoPoint) => {
      setDraft(current => current && { ...current, point });
      findAddress(point);
    },
    [findAddress],
  );

  const clear = useCallback(() => {
    forgetLookup();
    setDraft(null);
  }, [forgetLookup]);

  /** Whether leaving now would lose something. The address follows the pin by itself, so it doesn't count. */
  const changed =
    draft !== null && formSnapshot({ ...draft, address: '' }) !== formSnapshot({ ...opened, address: '' });

  return { draft, changed, startNew, startEdit, change, move, clear };
}
