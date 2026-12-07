import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import type { BehaviorEntry } from '../../../types/behavior';
import type { DeadlockMatch } from '../../../types/deadlock';
import { Colors } from '../../../utils/colors';
import { addMatchLogs } from '../../../utils/deadlock-utils';
import { BehaviorLogItem } from '../../behavior-screen/components/behavior-log-item';

interface BlitzMatchPreviewProps {
  /** The behaviour Deadlock matches log to; the cards are drawn as its logs. */
  behavior?: BehaviorEntry;
  matches: DeadlockMatch[];
}

const noop = () => {};

/** Matches read from Blitz, drawn as the behaviour logs they would become (not saved). */
export function BlitzMatchPreview({ behavior, matches }: BlitzMatchPreviewProps) {
  const logs = useMemo(() => {
    let next = 0;
    return addMatchLogs([], matches, () => `blitz-preview-${next++}`).sort((a, b) => b.timestamp - a.timestamp);
  }, [matches]);

  if (matches.length === 0) return null;
  if (!behavior) {
    return <Text style={styles.note}>Choose a behavior under "Matches log to" to preview these as logs.</Text>;
  }
  return (
    <View style={styles.list}>
      <Text style={styles.label}>Log preview (not saved)</Text>
      {logs.map(log => (
        <BehaviorLogItem
          key={log.id}
          behavior={behavior}
          log={log}
          elapsedTick={0}
          onEdit={noop}
          style={styles.card}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 6 },
  label: { color: Colors.text.faint, fontSize: 11, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  card: { marginHorizontal: 0, marginVertical: 0, borderWidth: 1, borderColor: Colors.border.default },
  note: { color: Colors.text.muted, fontSize: 12 },
});
