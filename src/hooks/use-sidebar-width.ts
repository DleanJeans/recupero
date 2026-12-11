import { useCallback, useState } from 'react';
import { SIDEBAR_DEFAULT_WIDTH, settleSidebarWidth } from '../utils/nav-layout-utils';

const STORAGE_KEY = 'recupero.sidebarWidth';

function readWidth(): number {
  try {
    const saved = globalThis.localStorage?.getItem(STORAGE_KEY);
    return saved ? settleSidebarWidth(Number(saved)) : SIDEBAR_DEFAULT_WIDTH;
  } catch {
    return SIDEBAR_DEFAULT_WIDTH;
  }
}

/** Width of the desktop sidebar, remembered in this browser (it only appears on wide web windows). */
export function useSidebarWidth(): [number, (width: number) => void] {
  const [width, setWidth] = useState(readWidth);
  const save = useCallback((next: number) => {
    const settled = settleSidebarWidth(next);
    setWidth(settled);
    try {
      globalThis.localStorage?.setItem(STORAGE_KEY, String(settled));
    } catch {
      // Private mode or storage off: the width just isn't remembered
    }
  }, []);
  return [width, save];
}
