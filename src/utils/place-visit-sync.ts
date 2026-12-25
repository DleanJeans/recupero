import { AppState } from 'react-native';
import { useBehaviorStore } from '../store/behavior-store';
import { useCuesStore } from '../store/cues-store';
import { usePlaceVisitsStore } from '../store/place-visits-store';
import { useSettingsStore } from '../store/settings-store';
import { distanceMeters } from './geofence-utils';
import { getCurrentPointIfPermitted } from './location-utils';
import { syncPlaceVisitNotifications } from './place-visit-notifications';
import { reloadPlaceVisits, settlePlaceVisits, settlePlaceVisitsNow } from './place-visit-settle';
import { enterPlace, leavePlace } from './place-visit-utils';
import { waitForHydration } from './store-hydration';

const POSITION_TIMEOUT_MS = 10_000;
/** How far past the watched area counts as clearly gone, so a wobbly position doesn't end a visit. */
const CLEARLY_AWAY_M = 100;

function syncNotifications(): Promise<void> {
  return syncPlaceVisitNotifications(
    usePlaceVisitsStore.getState().visits,
    useBehaviorStore.getState().behaviors,
    useCuesStore.getState().places,
  );
}

/** A geofence event at a saved place, possibly with the app closed: only the visit is saved, the log is made later. */
export async function notePlaceVisitEvent(placeId: string, direction: 'enter' | 'exit', now: number): Promise<void> {
  await Promise.all([waitForHydration(useBehaviorStore), waitForHydration(useCuesStore)]);
  await reloadPlaceVisits();
  const { visits, setVisits } = usePlaceVisitsStore.getState();
  const { behaviors } = useBehaviorStore.getState();
  const next = direction === 'enter' ? enterPlace(visits, behaviors, placeId, now) : leavePlace(visits, placeId, now);
  if (next === visits) return;
  setVisits(next);
  await syncNotifications();
}

/** "Not this time", "Undo", "Don't log" and "Log it", from a notification or in the app. */
export async function answerPlaceVisit(visitId: string, answer: 'log' | 'skip'): Promise<void> {
  await Promise.all([waitForHydration(useBehaviorStore), waitForHydration(useCuesStore)]);
  await reloadPlaceVisits();
  usePlaceVisitsStore.getState().updateVisit(visitId, { answer });
  await syncNotifications();
  if (AppState.currentState === 'active') settlePlaceVisitsNow();
}

/** Ends a visit by hand while still there. */
export function endPlaceVisit(visitId: string, now = Date.now()): void {
  usePlaceVisitsStore.getState().updateVisit(visitId, { leftAt: now, closed: true, answer: 'log' });
  settlePlaceVisitsNow(now);
  void syncNotifications();
}

/** Android can miss a leave (or report one while you stay), so check the position against the visits going on. */
async function checkVisitPositions(): Promise<void> {
  const current = usePlaceVisitsStore.getState().visits.filter(visit => !visit.logId && !visit.closed);
  if (current.length === 0) return;
  const point = await Promise.race([
    getCurrentPointIfPermitted().catch(() => null),
    new Promise<null>(resolve => setTimeout(() => resolve(null), POSITION_TIMEOUT_MS)),
  ]);
  if (!point) return;
  const { places } = useCuesStore.getState();
  const { reminderRadiusM } = useSettingsStore.getState();
  const now = Date.now();
  const { visits, setVisits } = usePlaceVisitsStore.getState();
  let next = visits;
  for (const placeId of new Set(current.map(visit => visit.placeId))) {
    const place = places.find(candidate => candidate.id === placeId);
    if (!place) continue;
    const distance = distanceMeters(place, point);
    if (distance > reminderRadiusM + CLEARLY_AWAY_M) next = leavePlace(next, placeId, now, true);
    else if (distance < reminderRadiusM / 2 && next.some(visit => visit.placeId === placeId && visit.leftAt != null)) {
      next = enterPlace(next, useBehaviorStore.getState().behaviors, placeId, now, { resumeOnly: true });
    }
  }
  if (next !== visits) setVisits(next);
}

/** Recupero was opened: take over what happened in the background, then log what is finished. */
export async function refreshPlaceVisits(): Promise<void> {
  await Promise.all([
    waitForHydration(useBehaviorStore),
    waitForHydration(useCuesStore),
    waitForHydration(useSettingsStore),
  ]);
  await reloadPlaceVisits();
  await checkVisitPositions();
  await settlePlaceVisits();
  await syncNotifications();
}
