import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { CueSegmentedControl } from '../../../components/cues/cue-segmented-control';
import { IconTile } from '../../../components/icon-tile';
import { Text } from '../../../components/text';
import { useCravingsStore } from '../../../store/cravings-store';
import { useSettingsStore } from '../../../store/settings-store';
import type { BehaviorEntry } from '../../../types/behavior';
import type { VoteMode } from '../../../types/identity';
import { Colors } from '../../../utils/colors';
import { formatVotes, getVoterName, getVoterVotes } from '../../../utils/identity-utils';

const LOG_MODES: ReadonlyArray<{ value: VoteMode; label: string }> = [
  { value: 'log', label: 'Each log' },
  { value: 'day', label: '1 a day' },
];
const URGE_MODE = { value: 'urge', label: 'Urge resisted' } as const;

interface Props {
  behavior: BehaviorEntry;
  mode: VoteMode;
  onChangeMode: (mode: VoteMode) => void;
  onRemove: () => void;
}

/** A behaviour that votes for the identity, and what of it counts. */
export function VoterRow({ behavior, mode, onChangeMode, onRemove }: Props) {
  const cravings = useCravingsStore(state => state.cravings);
  const hidePrivate = useSettingsStore(state => state.hidePrivate);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const name = getVoterName(behavior, hidePrivate);
  const hasUrges =
    mode === 'urge' || behavior.type === 'undesirable' || cravings.some(craving => craving.behaviorId === behavior.id);
  return (
    <View style={styles.row}>
      <View style={styles.top}>
        <IconTile
          value={behavior.icon}
          fallback="⏱️"
          size={38}
          radius={11}
          emojiSize={21}
        />
        <View style={styles.texts}>
          <Text
            style={styles.name}
            numberOfLines={1}
          >
            {name}
          </Text>
          <Text style={styles.votes}>{formatVotes(getVoterVotes(behavior, mode, cravings, dayCutoffHour).length)}</Text>
        </View>
        <Button
          variant="icon"
          onPress={onRemove}
          accessibilityLabel={`Remove ${name}`}
        >
          <Ionicons
            name="close"
            size={22}
            color={Colors.text.light}
          />
        </Button>
      </View>
      <CueSegmentedControl
        value={mode}
        options={hasUrges ? [...LOG_MODES, URGE_MODE] : LOG_MODES}
        onChange={onChangeMode}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { backgroundColor: Colors.bg.card, borderRadius: 16, padding: 12, gap: 10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  texts: { flex: 1, minWidth: 0 },
  name: { color: Colors.text.primary, fontSize: 16, fontWeight: '600' },
  votes: { color: Colors.text.light, fontSize: 13 },
});
