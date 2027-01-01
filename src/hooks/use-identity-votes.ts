import { useMemo } from 'react';
import { useBehaviorStore } from '../store/behavior-store';
import { useCravingsStore } from '../store/cravings-store';
import { useIdentitiesStore } from '../store/identities-store';
import { useSettingsStore } from '../store/settings-store';
import type { Identity, IdentityVote, IdentityVoter } from '../types/identity';
import { getIdentityStats, getIdentityVotes, type IdentityStats, VOTE_DECAY_CHECK_MS } from '../utils/identity-utils';
import { useNow } from './use-now';
import { useTodayStr } from './use-today-str';

export interface IdentityWithVotes {
  identity: Identity;
  votes: IdentityVote[];
  stats: IdentityStats;
}

/** Every identity with its votes and where its bar is. */
export function useIdentityVotes(): IdentityWithVotes[] {
  const identities = useIdentitiesStore(state => state.identities);
  const behaviors = useBehaviorStore(state => state.behaviors);
  const categories = useBehaviorStore(state => state.categories);
  const cravings = useCravingsStore(state => state.cravings);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const today = useTodayStr();
  const checked = useNow(VOTE_DECAY_CHECK_MS);
  return useMemo(
    () =>
      identities.map(identity => {
        const votes = getIdentityVotes(
          identity.voters,
          behaviors,
          cravings,
          dayCutoffHour,
          categories,
          Math.max(checked, Date.now()),
        );
        return { identity, votes, stats: getIdentityStats(votes, today, dayCutoffHour) };
      }),
    [identities, behaviors, cravings, dayCutoffHour, categories, today, checked],
  );
}

/** The votes some voters would give, e.g. while an identity is being edited. */
export function useVotesOf(voters: readonly IdentityVoter[]): { votes: IdentityVote[]; stats: IdentityStats } {
  const behaviors = useBehaviorStore(state => state.behaviors);
  const categories = useBehaviorStore(state => state.categories);
  const cravings = useCravingsStore(state => state.cravings);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const today = useTodayStr();
  const checked = useNow(VOTE_DECAY_CHECK_MS);
  return useMemo(() => {
    const votes = getIdentityVotes(
      voters,
      behaviors,
      cravings,
      dayCutoffHour,
      categories,
      Math.max(checked, Date.now()),
    );
    return { votes, stats: getIdentityStats(votes, today, dayCutoffHour) };
  }, [voters, behaviors, cravings, dayCutoffHour, categories, today, checked]);
}
