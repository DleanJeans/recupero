import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

/** Web: ⌘ Enter (Ctrl Enter) runs `action`, ahead of the field the cursor is in. */
export function useModEnter(action: () => void, on: boolean): void {
  const latest = useRef(action);
  latest.current = action;
  useEffect(() => {
    if (Platform.OS !== 'web' || !on) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      event.stopPropagation();
      latest.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [on]);
}
