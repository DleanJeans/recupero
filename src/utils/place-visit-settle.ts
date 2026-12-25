import { useBehaviorStore } from '../store/behavior-store';
import { usePlaceVisitsStore } from '../store/place-visits-store';
import { placeCueRef } from './cue-utils';
import { buildTimerLogMetadata } from './metadata-link-utils';
import { closeStaleVisits, getPlaceVisitStatus, isVisitAlreadyLogged, type PlaceVisit } from './place-visit-utils';
import { waitForHydration } from './store-hydration';
import { queueNextAfterLog } from './up-next-queue';

/** Reads visits the background copy of the app saved (geofence events and notification buttons run there). */
export async function reloadPlaceVisits(): Promise<void> {
  await waitForHydration(usePlaceVisitsStore);
  try {
    await usePlaceVisitsStore.persist.rehydrate();
  } catch (error) {
    console.warn('Place visits reload failed', error);
  }
}

function logVisit(visit: PlaceVisit, leftAt: number): string | undefined {
  const { behaviors, categories, logBehavior } = useBehaviorStore.getState();
  const behavior = behaviors.find(candidate => candidate.id === visit.behaviorId);
  if (!behavior || isVisitAlreadyLogged(visit, behavior)) return undefined;
  const logId = logBehavior(
    behavior.id,
    visit.enteredAt,
    buildTimerLogMetadata(behavior, categories, undefined, undefined),
    leftAt,
    [placeCueRef(visit.placeId)],
    undefined,
    'place',
  );
  queueNextAfterLog(behavior.id, logId);
  return logId;
}

/**
 * Turns finished visits into logs, takes back undone ones and forgets the rest. Only runs while Recupero is open:
 * a log saved by the background copy of the app could be overwritten by the one on screen.
 */
export function settlePlaceVisitsNow(now = Date.now()): void {
  const { visits, setVisits } = usePlaceVisitsStore.getState();
  if (visits.length === 0) return;
  const closed = closeStaleVisits(visits, now);
  let changed = closed !== visits;
  const kept = closed.flatMap(visit => {
    const behavior = useBehaviorStore.getState().behaviors.find(candidate => candidate.id === visit.behaviorId);
    const config = behavior?.archivedAt == null ? behavior?.autoLogPlaces : undefined;
    // Turned off or moved to other places while there: an unfinished visit no longer counts.
    const status = config ? getPlaceVisitStatus(visit, config, now) : visit.logId ? 'logged' : 'drop';
    if (status === 'undo' && visit.logId) useBehaviorStore.getState().removeLog(visit.behaviorId, visit.logId);
    if (status === 'undo' || status === 'drop') {
      changed = true;
      return [];
    }
    if (status !== 'log' || visit.leftAt == null) return [visit];
    changed = true;
    const logId = logVisit(visit, visit.leftAt);
    return logId ? [{ ...visit, logId, answer: undefined }] : [];
  });
  if (changed) setVisits(kept);
}

export async function settlePlaceVisits(now = Date.now()): Promise<void> {
  await waitForHydration(useBehaviorStore);
  await reloadPlaceVisits();
  settlePlaceVisitsNow(now);
}
