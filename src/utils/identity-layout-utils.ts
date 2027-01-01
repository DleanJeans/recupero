import { gridColumns } from './wide-layout-utils';

/** Space between two tubes. */
export const TUBE_GAP = 10;
/** Narrowest a tube's column gets: room for "SSS+" and for a long word under it. */
const TUBE_MIN_WIDTH = 78;
const TUBE_MAX_WIDTH = 150;
const TUBE_MAX_HEIGHT = 360;
const TUBE_MIN_HEIGHT = 190;

/** Size of the tubes: four across a phone, wider apart on a wide window, and shorter when they need a second row. */
export function getTubeLayout(width: number, windowHeight: number, count: number) {
  const fitting = gridColumns(width, TUBE_MIN_WIDTH, TUBE_GAP, 12);
  // Few tubes keep the width they'd have in a full row of four instead of stretching
  const columns = Math.min(fitting, Math.max(4, count));
  const itemWidth = Math.min(TUBE_MAX_WIDTH, Math.floor((width - TUBE_GAP * (columns - 1)) / columns));
  const share = count > columns ? 0.28 : 0.42;
  const tubeHeight = Math.round(Math.min(TUBE_MAX_HEIGHT, Math.max(TUBE_MIN_HEIGHT, windowHeight * share)));
  return { columns, itemWidth, tubeHeight };
}
