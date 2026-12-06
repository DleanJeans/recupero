import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useCuesStore } from '../store/cues-store';
import { useScreenUiStore } from '../store/screen-ui-store';
import { findPlaceAtPoint } from '../utils/geofence-utils';
import { getCurrentPointIfPermitted } from '../utils/location-utils';

/** While `enabled`, finds the saved place the phone is in (on start and each time the app comes back)
 *  and keeps it in screen-ui-store for the "Most logged here" sort. Never asks for location access. */
export function useDetectHerePlace(enabled: boolean) {
  const places = useCuesStore(s => s.places);
  const setDetected = useScreenUiStore(s => s.setHomeDetectedPlaceId);

  useEffect(() => {
    if (!enabled || places.length === 0) return;
    let cancelled = false;
    const detect = () => {
      getCurrentPointIfPermitted()
        .then(point => {
          if (cancelled) return;
          setDetected(point ? (findPlaceAtPoint(places, point)?.id ?? null) : null);
        })
        .catch(() => {
          if (!cancelled) setDetected(null);
        });
    };
    detect();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') detect();
    });
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, [enabled, places, setDetected]);
}
