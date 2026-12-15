export type EscapeAction = 'ignore' | 'blur' | 'back';

export interface EscapeContext {
  /** Something else (a dropdown, a dialog) already handled this key press. */
  handled: boolean;
  /** A modal, sheet or dialog is open and closes itself on Esc. */
  overlayOpen: boolean;
  /** A text field has focus. */
  typing: boolean;
  canGoBack: boolean;
}

/** What the web Esc key should do: close overlays first, then leave text fields, then go back. */
export function getEscapeAction({ handled, overlayOpen, typing, canGoBack }: EscapeContext): EscapeAction {
  if (handled || overlayOpen) return 'ignore';
  if (typing) return 'blur';
  return canGoBack ? 'back' : 'ignore';
}

export function isTextEntryElement(element: Element | null): boolean {
  if (!element) return false;
  const tag = element.tagName;
  return (
    tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (element as HTMLElement).isContentEditable === true
  );
}
