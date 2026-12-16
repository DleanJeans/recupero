import { useEffect } from 'react';
import { Platform } from 'react-native';
import { getLogShortcut } from '../utils/web-shortcut-utils';

interface Handlers {
  onLog: () => void;
  onSaveLater?: () => void;
  disabled?: boolean;
}

/** Web only: Ctrl+Enter logs and Ctrl+S saves for later (the browser's own Save dialog is suppressed). */
export function useWebLogShortcuts({ onLog, onSaveLater, disabled }: Handlers): void {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined' || disabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const shortcut = getLogShortcut(event);
      if (shortcut == null || event.defaultPrevented) return;
      if (shortcut === 'save-later') {
        event.preventDefault();
        onSaveLater?.();
      } else {
        event.preventDefault();
        onLog();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onLog, onSaveLater, disabled]);
}
