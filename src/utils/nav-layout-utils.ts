/**
 * Where the five main tabs sit:
 * - bottom: the phone tab bar (portrait, narrow windows)
 * - rail: icon-only column on the left (phone landscape, small browser windows)
 * - sidebar: labelled column on the left (desktop browser windows)
 */
export type NavLayout = 'bottom' | 'rail' | 'sidebar';

export const RAIL_MIN_WIDTH = 700;
export const SIDEBAR_MIN_WIDTH = 1100;

export function getNavLayout(width: number, height: number): NavLayout {
  if (width >= SIDEBAR_MIN_WIDTH) return 'sidebar';
  if (width >= RAIL_MIN_WIDTH && width > height) return 'rail';
  return 'bottom';
}

/** "/" focuses the header search on the web, unless you are already typing somewhere or holding a modifier. */
export function isSearchShortcut(
  event: { key: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean },
  targetTagName: string | undefined,
  targetEditable: boolean,
): boolean {
  if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return false;
  if (targetEditable) return false;
  const tag = targetTagName?.toUpperCase();
  return tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT';
}
