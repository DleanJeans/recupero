import { useFloatingPillsStore } from '../store/floating-pills-store';
import { getMapControlsBottom } from '../utils/people-map-utils';

/** Where the buttons and hint of the people map sit, above the floating pills when there are some. */
export function useMapControlsBottom(): number {
  return useFloatingPillsStore(state => getMapControlsBottom(state.height));
}
