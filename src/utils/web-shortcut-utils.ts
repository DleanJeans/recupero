export type LogShortcut = 'log' | 'save-later';

interface KeyEventLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

/** Ctrl+Enter (or Cmd+Enter) logs; Ctrl+S (or Cmd+S) saves the log for later. Other keys are not shortcuts. */
export function getLogShortcut(event: KeyEventLike): LogShortcut | null {
  if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return null;
  if (event.key === 'Enter') return 'log';
  if (event.key.toLowerCase() === 's') return 'save-later';
  return null;
}

/** The modifier key name shown in shortcut hints: Cmd on Apple platforms, Ctrl elsewhere. */
export function getModifierLabel(platform: string): 'Ctrl' | '⌘' {
  return /mac|iphone|ipad/i.test(platform) ? '⌘' : 'Ctrl';
}
