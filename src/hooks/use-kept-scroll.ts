import { useMemo } from 'react';
import { createKeptScroll } from '../utils/kept-scroll-utils';

/** Spread on a ScrollView so it keeps its scroll position while it is unmounted. */
export function useKeptScroll(key: string) {
  return useMemo(() => createKeptScroll(key), [key]);
}
