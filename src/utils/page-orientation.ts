import { isLandscape } from './wide-layout-utils';

/** Time for the on-screen keyboard to close and give the page its height back after a text box loses focus. */
export const KEYBOARD_CLOSE_MS = 500;

/** Input types that take no typing, so they open no keyboard. */
const NON_TEXT_INPUTS = new Set(['button', 'checkbox', 'color', 'file', 'image', 'radio', 'range', 'reset', 'submit']);

function isTextBox(element: Element | null): boolean {
  if (!element) return false;
  if (element.tagName === 'INPUT') return !NON_TEXT_INPUTS.has((element as HTMLInputElement).type);
  return element.tagName === 'TEXTAREA' || (element as HTMLElement).isContentEditable === true;
}

export interface PageOrientation {
  /** True when the page is wider than it is tall. */
  get: () => boolean;
  subscribe: (listener: () => void) => () => void;
}

/**
 * The web page's orientation. An on-screen keyboard makes the visible page shorter, which can look like landscape:
 * the screen would switch columns, and the text box being typed in would be rebuilt and lose its focus. So this reads
 * the whole page rather than the visible part, and holds still while a text box has focus and until the keyboard closed.
 */
export function createPageOrientation(win: Window): PageOrientation {
  const { document } = win;
  const read = () => isLandscape(document.documentElement.clientWidth, document.documentElement.clientHeight);
  const listeners = new Set<() => void>();
  let landscape = read();
  let closing: ReturnType<typeof setTimeout> | undefined;

  const update = () => {
    if (closing != null || isTextBox(document.activeElement)) return;
    const next = read();
    if (next === landscape) return;
    landscape = next;
    for (const listener of listeners) listener();
  };

  win.addEventListener('resize', update);
  document.addEventListener('focusout', () => {
    clearTimeout(closing);
    closing = setTimeout(() => {
      closing = undefined;
      update();
    }, KEYBOARD_CLOSE_MS);
  });

  return {
    get: () => landscape,
    subscribe: listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
