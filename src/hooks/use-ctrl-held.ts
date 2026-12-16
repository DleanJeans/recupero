import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

/** Web only: true while Ctrl (or Cmd) is held down. Always false on native. */
export function useCtrlHeld(): boolean {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const sync = (event: KeyboardEvent) => setHeld(event.ctrlKey || event.metaKey);
    const clear = () => setHeld(false);
    window.addEventListener('keydown', sync);
    window.addEventListener('keyup', sync);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', sync);
      window.removeEventListener('keyup', sync);
      window.removeEventListener('blur', clear);
    };
  }, []);
  return held;
}
