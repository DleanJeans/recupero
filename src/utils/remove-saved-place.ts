import { useBehaviorStore } from '../store/behavior-store';
import { useCuesStore } from '../store/cues-store';
import type { SavedPlace } from '../types/cue';
import { hasNeedsWaitingForHome, resumeNeedsWithoutHome } from './need-pause-sync';

const getTasksAt = (placeId: string) => (useBehaviorStore.getState().tasks ?? []).filter(t => t.placeId === placeId);

/** What deleting a place changes elsewhere, for the "Delete location?" message. */
export function getRemovePlaceMessage(place: SavedPlace): string {
  const lines = ['Cues using this place will be turned off.'];
  if (getTasksAt(place.id).length > 0) lines.push('Tasks for this place keep it as their own.');
  if (place.isHome && hasNeedsWaitingForHome()) lines.push("Needs paused until you're home will start again.");
  return lines.join(' ');
}

/** Deletes a saved place without leaving tasks pointing at nothing or needs waiting for a Home that is gone. */
export function removeSavedPlace(place: SavedPlace): void {
  const { name, emoji, lat, lng, radiusM } = place;
  for (const task of getTasksAt(place.id))
    useBehaviorStore
      .getState()
      .updateTask(task.id, { placeId: undefined, oneOffPlace: { name, emoji, lat, lng, radiusM } });
  useCuesStore.getState().removePlace(place.id);
  resumeNeedsWithoutHome();
}
