import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import type { AdenosineSleepResult } from '../../../utils/adenosine-utils';
import { formatAdenosineHours, formatSleepDay } from '../../../utils/adenosine-utils';
import { Colors } from '../../../utils/colors';
import { formatDuration, formatTime } from '../../../utils/time-utils';

const SHOWN = 5;

interface AdenosineSleepsCardProps {
  sleeps: readonly AdenosineSleepResult[];
}

/** Recent sleeps, newest first, with how much buildup each one cleared. */
export function AdenosineSleepsCard({ sleeps }: AdenosineSleepsCardProps) {
  if (sleeps.length === 0) return null;
  return (
    <View style={styles.card}>
      {sleeps.slice(0, SHOWN).map(sleep => (
        <View
          key={`${sleep.logId}-${sleep.start}`}
          style={styles.row}
        >
          <Text
            style={styles.when}
            numberOfLines={1}
          >
            {`${formatSleepDay(sleep.start)} ${formatTime(sleep.start)}–${formatTime(sleep.end)} · ${formatDuration(sleep.asleepHours * 3_600_000)}`}
          </Text>
          <Text
            style={styles.change}
            numberOfLines={1}
          >
            {`${formatAdenosineHours(sleep.before)} → ${formatAdenosineHours(sleep.after)}`}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, paddingVertical: 7 },
  when: { color: Colors.text.secondary, fontSize: 13, flexShrink: 1 },
  change: { color: Colors.text.muted, fontSize: 13, flexShrink: 0 },
});
