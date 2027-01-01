import { mixColors } from './project-time-utils';

const DARK = '#121212';

/** An identity's own colour at the strengths its bars use: the empty part, the filled part, and today's brighter end. */
export function getIdentityTones(color: string) {
  return {
    empty: mixColors(color, '#171717', 0.13),
    fill: mixColors(color, DARK, 0.42),
    today: mixColors(color, DARK, 0.64),
  };
}

/** The same for a thin track on a card, which needs stronger colours to be seen. */
export function getIdentityTrackTones(color: string) {
  return { empty: '#3a3a3a', fill: mixColors(color, DARK, 0.62), today: color };
}
