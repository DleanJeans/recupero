import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import { formatDuration } from '../../../utils/time-utils';

interface Props {
  /** The day of the logs below, e.g. "Sun, Dec 27". */
  label: string;
  /** Time back from the log above, set while Gaps is on, with the XP that decay took in it. */
  gap?: { earlierMs: number; laterMs: number; lostXp?: number };
  /** First line under a section title sits closer to it. */
  first?: boolean;
}

/** The date over one day's logs: Sun, Dec 27 ────── 2d 3h · −5 XP */
export function DayLine({ label, gap, first }: Props) {
  const durationMs = gap ? Math.max(0, gap.laterMs - gap.earlierMs) : 0;
  const lost = Math.round(gap?.lostXp ?? 0);
  const showDuration = gap != null && (durationMs >= 60_000 || lost > 0);

  return (
    <View style={[styles.row, first && styles.first]}>
      <Text
        style={styles.label}
        numberOfLines={1}
      >
        {label}
      </Text>
      <View style={styles.line} />
      {showDuration ? (
        <Text
          style={styles.gapText}
          numberOfLines={1}
        >
          {formatDuration(durationMs)}
          {lost > 0 ? <Text style={styles.decayLabel}>{` · −${lost} XP`}</Text> : null}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    marginBottom: 3,
    marginHorizontal: 16,
  },
  first: {
    marginTop: 2,
  },
  label: {
    color: Colors.text.secondary,
    fontSize: 13,
    fontWeight: '700',
  },
  line: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.border.dim,
  },
  gapText: {
    color: Colors.text.faint,
    fontSize: 11,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  decayLabel: {
    color: Colors.cooldown.red,
    fontSize: 11,
    fontWeight: '600',
  },
});
