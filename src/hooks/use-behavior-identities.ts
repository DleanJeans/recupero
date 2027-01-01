import { useMemo } from 'react';
import { useIdentitiesStore } from '../store/identities-store';
import type { BehaviorEntry } from '../types/behavior';
import type { Identity } from '../types/identity';
import { getIdentitiesOfBehavior } from '../utils/identity-utils';

/** Identities that a behaviour's logs vote for. */
export function useBehaviorIdentities(behavior: BehaviorEntry): Identity[] {
  const identities = useIdentitiesStore(state => state.identities);
  return useMemo(() => getIdentitiesOfBehavior(identities, behavior), [identities, behavior]);
}
