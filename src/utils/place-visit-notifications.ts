import * as Notifications from 'expo-notifications';
import { usePlaceVisitsStore } from '../store/place-visits-store';
import type { BehaviorEntry } from '../types/behavior';
import type { SavedPlace } from '../types/cue';
import { settlePlaceVisits } from './place-visit-settle';
import { getPlaceVisitNotifications, type PlaceVisit, type PlaceVisitNotificationKind } from './place-visit-utils';
import { hasNotificationPermission, REMINDER_CHANNEL_ID, setupReminderNotifications } from './reminder-notifications';
import { formatDuration, formatTime } from './time-utils';

const PLACE_VISIT_KIND = 'place-visit';
const ID_PREFIX = 'place-visit:';
/** A notification due this recently (e.g. leaving with no wait set) still shows, right away. */
const DUE_NOW_MS = 10_000;

const SKIP_ACTION = 'visit-skip';
const LOG_ACTION = 'visit-log';
const KEEP_ACTION = 'visit-keep';
const EDIT_ACTION = 'visit-edit';

export function isPlaceVisitNotificationData(data: unknown): data is { kind: string; visitId: string } {
  const value = data as { kind?: unknown; visitId?: unknown } | null | undefined;
  return value?.kind === PLACE_VISIT_KIND && typeof value.visitId === 'string';
}

/** What a button that doesn't open Recupero asks for. Undefined for Edit and for tapping the notification. */
export function parsePlaceVisitAction(actionIdentifier: string): 'skip' | 'log' | 'keep' | undefined {
  if (actionIdentifier === SKIP_ACTION) return 'skip';
  if (actionIdentifier === LOG_ACTION) return 'log';
  if (actionIdentifier === KEEP_ACTION) return 'keep';
  return undefined;
}

const BUTTONS: Record<PlaceVisitNotificationKind, { id: string; title: string }[]> = {
  started: [
    { id: SKIP_ACTION, title: 'Not this time' },
    { id: KEEP_ACTION, title: 'Keep going' },
  ],
  logged: [
    { id: SKIP_ACTION, title: 'Undo' },
    { id: EDIT_ACTION, title: 'Edit' },
  ],
  ask: [
    { id: SKIP_ACTION, title: "Don't log" },
    { id: LOG_ACTION, title: 'Log it' },
  ],
};

function getText(visit: PlaceVisit, kind: PlaceVisitNotificationKind, name: string, place: string) {
  const from = formatTime(visit.enteredAt);
  if (kind === 'started' || visit.leftAt == null) return { title: `${name} started`, body: `${place}, since ${from}` };
  const length = formatDuration(visit.leftAt - visit.enteredAt);
  const range = `${from} to ${formatTime(visit.leftAt)}`;
  return kind === 'ask'
    ? { title: `Log ${name}?`, body: `${place}, ${range}, ${length}` }
    : { title: `Logged ${name}, ${length}`, body: `${place}, ${range}` };
}

let queue: Promise<void> = Promise.resolve();
/** Already scheduled by this run of the app; one that has just shown is no longer in the scheduled list. */
const shown = new Set<string>();

/** Makes the scheduled notifications match the visits: "started" after the minimum stay, "logged" after leaving. */
export function syncPlaceVisitNotifications(
  visits: ReadonlyArray<PlaceVisit>,
  behaviors: ReadonlyArray<BehaviorEntry>,
  places: ReadonlyArray<SavedPlace>,
): Promise<void> {
  queue = queue
    .then(async () => {
      const now = Date.now();
      const scheduled = (await Notifications.getAllScheduledNotificationsAsync())
        .map(request => request.identifier)
        .filter(id => id.startsWith(ID_PREFIX));
      const wanted = getPlaceVisitNotifications(visits, behaviors)
        .filter(({ at }) => at > now - DUE_NOW_MS)
        .map(entry => ({ ...entry, identifier: `${ID_PREFIX}${entry.kind}:${entry.at}:${entry.visit.id}` }));
      await Promise.all(
        scheduled
          .filter(id => !wanted.some(entry => entry.identifier === id))
          .map(id => {
            shown.delete(id);
            return Notifications.cancelScheduledNotificationAsync(id);
          }),
      );
      const missing = wanted.filter(entry => !scheduled.includes(entry.identifier) && !shown.has(entry.identifier));
      if (missing.length === 0 || !(await hasNotificationPermission())) return;
      await setupReminderNotifications();
      for (const { visit, kind, at, identifier } of missing) {
        const behavior = behaviors.find(candidate => candidate.id === visit.behaviorId);
        const place = places.find(candidate => candidate.id === visit.placeId);
        if (!behavior || !place) continue;
        const categoryIdentifier = `place-visit-${kind}`;
        await Notifications.setNotificationCategoryAsync(
          categoryIdentifier,
          BUTTONS[kind].map(button => ({
            identifier: button.id,
            buttonTitle: button.title,
            options: { opensAppToForeground: button.id === EDIT_ACTION },
          })),
        );
        shown.add(identifier);
        await Notifications.scheduleNotificationAsync({
          identifier,
          content: {
            ...getText(visit, kind, behavior.name, place.name),
            data: { kind: PLACE_VISIT_KIND, visitId: visit.id },
            categoryIdentifier,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: Math.max(1, Math.round((at - now) / 1000)),
            channelId: REMINDER_CHANNEL_ID,
          },
        });
      }
    })
    .catch(error => console.warn('Place visit notifications failed', error));
  return queue;
}

/** Tapping a visit's notification: logs it if it is due and returns that log, to open it. */
export async function openPlaceVisit(visitId: string): Promise<{ behaviorId: string; logId: string } | undefined> {
  await settlePlaceVisits();
  const visit = usePlaceVisitsStore.getState().visits.find(candidate => candidate.id === visitId);
  return visit?.logId ? { behaviorId: visit.behaviorId, logId: visit.logId } : undefined;
}
