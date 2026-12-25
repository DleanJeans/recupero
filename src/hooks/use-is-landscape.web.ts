import { useSyncExternalStore } from 'react';
import { createPageOrientation } from '../utils/page-orientation';

const orientation = createPageOrientation(window);

/** True when the page is wider than it is tall, not counting the height an on-screen keyboard takes. */
export function useIsLandscape(): boolean {
  return useSyncExternalStore(orientation.subscribe, orientation.get, orientation.get);
}
