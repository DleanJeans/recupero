import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useBehaviorIdentities } from '../../hooks/use-behavior-identities';
import { useSettingsStore } from '../../store/settings-store';
import type { BehaviorEntry } from '../../types/behavior';
import { Colors } from '../../utils/colors';
import { countVotingLogs, formatBehaviorVotes } from '../../utils/identity-utils';
import { getThresholds } from '../../utils/star-utils';
import { Text } from '../text';
import { IdentityIcons } from './identity-icons';

interface Props {
  behavior: BehaviorEntry;
  /** Day (YYYY-MM-DD) whose votes are counted. */
  dateStr: string;
  todayStr: string;
}

/** Whose votes a behaviour's logs are, on a Routines card. One with a target shows the icons on its target bar. */
export function BehaviorVotesLine({ behavior, dateStr, todayStr }: Props) {
  const identities = useBehaviorIdentities(behavior.id);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  if (identities.length === 0 || getThresholds(behavior)) return null;
  const logs = countVotingLogs(behavior, dateStr, dayCutoffHour);
  return (
    <View style={styles.row}>
      <IdentityIcons
        identities={identities}
        size={14}
      />
      <Text
        style={styles.text}
        numberOfLines={1}
      >
        {formatBehaviorVotes(identities, behavior.id, logs, dateStr === todayStr)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 5 },
  text: { color: Colors.text.light, fontSize: 12, flexShrink: 1 },
});
