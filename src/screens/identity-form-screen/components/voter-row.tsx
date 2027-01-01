import React from 'react';
import { CueSegmentedControl } from '../../../components/cues/cue-segmented-control';
import { useCravingsStore } from '../../../store/cravings-store';
import { useSettingsStore } from '../../../store/settings-store';
import type { BehaviorEntry } from '../../../types/behavior';
import type { IdentityVoter } from '../../../types/identity';
import {
  formatVotesLeft,
  getVoterName,
  getVoterVotes,
  hasTimedLogs,
  LOG_VOTE_MODES,
  withoutDecay,
} from '../../../utils/identity-utils';
import { VoterCard } from './voter-card';
import { VoterLengthField } from './voter-length-field';

const URGE_MODE = { value: 'urge', label: 'Urge resisted' } as const;

interface Props {
  behavior: BehaviorEntry;
  voter: IdentityVoter;
  onChange: (voter: IdentityVoter) => void;
  onRemove: () => void;
}

/** A behaviour that votes for the identity, and what of it counts. */
export function VoterRow({ behavior, voter, onChange, onRemove }: Props) {
  const { mode } = voter;
  const cravings = useCravingsStore(state => state.cravings);
  const hidePrivate = useSettingsStore(state => state.hidePrivate);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const name = getVoterName(behavior, hidePrivate);
  const hasUrges =
    mode === 'urge' || behavior.type === 'undesirable' || cravings.some(craving => craving.behaviorId === behavior.id);
  const countVotes = (entry: BehaviorEntry) => getVoterVotes(entry, voter, cravings, dayCutoffHour).length;
  return (
    <VoterCard
      icon={behavior.icon}
      fallback="⏱️"
      name={name}
      detail={formatVotesLeft(countVotes(behavior), countVotes(withoutDecay(behavior)))}
      onRemove={onRemove}
    >
      <CueSegmentedControl
        value={mode}
        options={hasUrges ? [...LOG_VOTE_MODES, URGE_MODE] : LOG_VOTE_MODES}
        onChange={next => onChange({ ...voter, mode: next })}
      />
      {mode !== 'urge' && (voter.minMinutes != null || hasTimedLogs(behavior)) && (
        <VoterLengthField
          minMinutes={voter.minMinutes}
          onChange={minMinutes => onChange({ ...voter, minMinutes })}
        />
      )}
    </VoterCard>
  );
}
