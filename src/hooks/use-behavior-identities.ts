import { useMemo } from 'react';
import { useIdentitiesStore } from '../store/identities-store';
import type { Identity } from '../types/identity';
import { getIdentitiesOfBehavior } from '../utils/identity-utils';

/** Identities that a behaviour's logs vote for. */
export function useBehaviorIdentities(behaviorId: string): Identity[] {
  const identities = useIdentitiesStore(state => state.identities);
  return useMemo(() => getIdentitiesOfBehavior(identities, behaviorId), [identities, behaviorId]);
}
