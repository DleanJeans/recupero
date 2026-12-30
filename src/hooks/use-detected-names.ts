import { useMemo } from 'react';
import { useNameTrackingStore } from '../store/name-tracking-store';
import { usePeopleStore } from '../store/people-store';
import { useSeenNamesStore } from '../store/seen-names-store';
import { buildDetectedNames } from '../utils/detected-name-utils';

/** The names read from chat apps on this phone, each with who it is. */
export function useDetectedNames() {
  const seen = useSeenNamesStore(state => state.names);
  const links = useNameTrackingStore(state => state.links);
  const ignored = useNameTrackingStore(state => state.ignored);
  const people = usePeopleStore(state => state.people);
  return useMemo(() => buildDetectedNames(seen, [...links, ...ignored], people), [seen, links, ignored, people]);
}
