import { Colors } from './colors';
import { mixColors } from './project-time-utils';

/** A dark fill with a little of the part's colour in it. Solid, so lines behind it don't show through. */
export const partTint = (color: string, share = 0.16): string => mixColors(color, '#1a1a1a', share);

/** The very dark fill of a zone on the map. */
export const partZoneFill = (color: string): string => mixColors(color, '#141414', 0.09);

/** Selected answers on the Parts screens. */
export const PART_CHOICE_ON = '#4a3a10';

/** Body text that is read, not labels: lighter than Colors.text.muted. */
export const PART_TEXT = Colors.text.secondary;
