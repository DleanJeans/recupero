import { useMemo } from 'react';
import { useBehaviorStore } from '../store/behavior-store';
import { useCuesStore } from '../store/cues-store';
import { usePlaceVisitsStore } from '../store/place-visits-store';
import { useSettingsStore } from '../store/settings-store';
import { listPlaceVisits, type PlaceVisitStatus } from '../utils/place-visit-utils';
import { useNow } from './use-now';

/** Stays at auto-logged places in any of these states, with their behaviour and place, and the time they were read at. */
export function usePlaceVisitList(statuses: ReadonlyArray<PlaceVisitStatus>) {
  const visits = usePlaceVisitsStore(s => s.visits);
  const behaviors = useBehaviorStore(s => s.behaviors);
  const places = useCuesStore(s => s.places);
  const hidePrivate = useSettingsStore(s => s.hidePrivate);
  const now = useNow(
    1000,
    visits.some(visit => !visit.logId),
  );
  const entries = useMemo(
    () => listPlaceVisits(visits, behaviors, places, now, hidePrivate).filter(entry => statuses.includes(entry.status)),
    [behaviors, hidePrivate, now, places, statuses, visits],
  );
  return { entries, now };
}
