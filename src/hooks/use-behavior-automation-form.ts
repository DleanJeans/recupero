import { useEffect, useRef, useState } from 'react';
import type { AutoLogPlaces, BehaviorEntry, QueueNext } from '../types/behavior';
import { DEFAULT_AUTO_LOG_PLACES } from '../utils/place-visit-utils';

const EMPTY_QUEUE: QueueNext = { items: [], skipIfDone: true };

/** Behaviour form state for "Queue next" and "Auto-log at places". `formKey` changes when a saved setting does. */
export function useBehaviorAutomationForm(behavior: BehaviorEntry | undefined, formKey: string) {
  const [queueEnabled, setQueueEnabled] = useState(() => behavior?.queueNext != null);
  const [queueNext, setQueueNext] = useState(() => behavior?.queueNext ?? EMPTY_QUEUE);
  const [placesEnabled, setPlacesEnabled] = useState(() => behavior?.autoLogPlaces != null);
  const [autoLogPlaces, setAutoLogPlaces] = useState(() => behavior?.autoLogPlaces ?? DEFAULT_AUTO_LOG_PLACES);

  const loadedKey = useRef(formKey);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only reload when a saved setting changed, not on new logs
  useEffect(() => {
    if (!behavior || loadedKey.current === formKey) return;
    loadedKey.current = formKey;
    setQueueEnabled(behavior.queueNext != null);
    setQueueNext(behavior.queueNext ?? EMPTY_QUEUE);
    setPlacesEnabled(behavior.autoLogPlaces != null);
    setAutoLogPlaces(behavior.autoLogPlaces ?? DEFAULT_AUTO_LOG_PLACES);
  }, [formKey]);

  /** Turned on without picking anything is the same as off. */
  const values: { queueNext: QueueNext | undefined; autoLogPlaces: AutoLogPlaces | undefined } = {
    queueNext: queueEnabled && queueNext.items.length > 0 ? queueNext : undefined,
    autoLogPlaces: placesEnabled && autoLogPlaces.placeIds.length > 0 ? autoLogPlaces : undefined,
  };
  const changed =
    JSON.stringify(values.queueNext) !== JSON.stringify(behavior?.queueNext) ||
    JSON.stringify(values.autoLogPlaces) !== JSON.stringify(behavior?.autoLogPlaces);

  return {
    queueEnabled,
    queueNext,
    setQueueNext,
    toggleQueue: () => setQueueEnabled(value => !value),
    placesEnabled,
    autoLogPlaces,
    setAutoLogPlaces,
    togglePlaces: () => setPlacesEnabled(value => !value),
    values,
    changed,
  };
}
