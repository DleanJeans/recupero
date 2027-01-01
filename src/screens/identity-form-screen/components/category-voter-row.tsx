import React from 'react';
import { CueSegmentedControl } from '../../../components/cues/cue-segmented-control';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useSettingsStore } from '../../../store/settings-store';
import type { BehaviorEntry } from '../../../types/behavior';
import type { IdentityVoter } from '../../../types/identity';
import {
  formatVotesLeft,
  getCategoryVotes,
  getVotingBehaviors,
  hasTimedLogs,
  LOG_VOTE_MODES,
  withoutDecay,
} from '../../../utils/identity-utils';
import { VoterCard } from './voter-card';
import { VoterLengthField } from './voter-length-field';

interface Props {
  voter: IdentityVoter;
  /** Every voter of the identity: a behaviour added on its own counts by its own rule. */
  voters: readonly IdentityVoter[];
  onChange: (voter: IdentityVoter) => void;
  onRemove: () => void;
}

/** A whole category that votes for the identity: every behaviour in it, also ones added later. */
export function CategoryVoterRow({ voter, voters, onChange, onRemove }: Props) {
  const category = useBehaviorStore(state => state.categories.find(({ id }) => id === voter.categoryId));
  const behaviors = useBehaviorStore(state => state.behaviors);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const members = getVotingBehaviors(voter, voters, behaviors);
  const countVotes = (entries: BehaviorEntry[]) => getCategoryVotes(voter, entries, dayCutoffHour).length;
  return (
    <VoterCard
      icon={category?.emoji}
      fallback="📁"
      name={category ? `All of ${category.name}` : 'Deleted category'}
      detail={`${formatVotesLeft(countVotes(members), countVotes(members.map(withoutDecay)))} · ${members.length} ${members.length === 1 ? 'behavior' : 'behaviors'}`}
      onRemove={onRemove}
    >
      <CueSegmentedControl
        value={voter.mode}
        options={LOG_VOTE_MODES}
        onChange={mode => onChange({ ...voter, mode })}
      />
      {(voter.minMinutes != null || members.some(hasTimedLogs)) && (
        <VoterLengthField
          minMinutes={voter.minMinutes}
          onChange={minMinutes => onChange({ ...voter, minMinutes })}
        />
      )}
    </VoterCard>
  );
}
