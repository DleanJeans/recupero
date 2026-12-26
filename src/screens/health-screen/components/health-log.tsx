import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import type { HealthLogEntry } from '../../../types/health-bar';
import { Colors } from '../../../utils/colors';
import { getHealthLogText } from '../../../utils/health-text-utils';
import { formatTime } from '../../../utils/time-utils';

interface HealthLogProps {
  /** Newest first. */
  entries: HealthLogEntry[];
  targetSleepHours: number;
}

/** What happened to a bar today, newest first. */
export function HealthLog({ entries, targetSleepHours }: HealthLogProps) {
  return (
    <View style={styles.card}>
      {entries.length === 0 ? <Text style={styles.empty}>Nothing yet today.</Text> : null}
      {entries.map(entry => {
        const { text, value } = getHealthLogText(entry, targetSleepHours);
        const down = (entry.amount ?? entry.rate ?? 0) < 0;
        return (
          <View
            key={entry.key}
            style={styles.row}
          >
            <Text
              style={styles.time}
              numberOfLines={1}
            >
              {entry.untimed ? 'Today' : formatTime(entry.ts)}
            </Text>
            <Text style={styles.text}>{text}</Text>
            {value ? (
              <Text
                style={[styles.value, down && styles.down]}
                numberOfLines={1}
              >
                {value}
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.bg.input,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  empty: { color: Colors.text.faint, fontSize: 13, paddingVertical: 6 },
  row: { flexDirection: 'row', gap: 10, paddingVertical: 6 },
  time: { minWidth: 62, flexShrink: 0, color: Colors.text.faint, fontSize: 12, lineHeight: 18 },
  text: { flex: 1, color: Colors.text.secondary, fontSize: 13, lineHeight: 18 },
  value: { flexShrink: 0, color: Colors.type.desirable, fontSize: 13, lineHeight: 18, fontWeight: '700' },
  down: { color: Colors.type.undesirable },
});
