import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useSprintScores } from '../../../hooks/use-sprint-scores';
import type { BehaviorEntry } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';

/** 2-min best and last, on the details of a behaviour that has logged one. */
export function SprintStats({ behavior }: { behavior: BehaviorEntry }) {
  const { scores } = useSprintScores(behavior);
  if (scores.best == null) return null;
  return (
    <View style={styles.row}>
      <View style={styles.stat}>
        <Text
          style={styles.label}
          numberOfLines={1}
        >
          2-min best
        </Text>
        <Text
          style={styles.value}
          numberOfLines={1}
        >
          {scores.best}
        </Text>
      </View>
      <View style={styles.stat}>
        <Text
          style={styles.label}
          numberOfLines={1}
        >
          Last
        </Text>
        <Text
          style={styles.value}
          numberOfLines={1}
        >
          {scores.last}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10, marginHorizontal: 16, marginBottom: 10 },
  stat: { flex: 1, alignItems: 'center', backgroundColor: Colors.bg.card, borderRadius: 12, padding: 10 },
  label: { color: Colors.text.muted, fontSize: 13 },
  value: { color: Colors.text.primary, fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
