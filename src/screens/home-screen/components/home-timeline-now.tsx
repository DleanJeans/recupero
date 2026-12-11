import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import { formatTime } from '../../../utils/time-utils';

const NOW_COLOR = '#4a9eff';

/**
 * The "Now" node at the end of the Routines timeline, with the current time in the time column.
 * Flipped (newest first), it sits on top and the line runs down from it instead.
 */
export function HomeTimelineNow({ now, first, flipped = false }: { now: number; first: boolean; flipped?: boolean }) {
  return (
    <View style={styles.row}>
      <Text
        style={styles.time}
        numberOfLines={1}
      >
        {formatTime(now, false)}
      </Text>
      <View style={styles.rail}>
        <View style={flipped ? styles.spacer : [styles.line, first && styles.lineHidden]} />
        <View style={styles.dot} />
        <View style={flipped ? [styles.line, first && styles.lineHidden] : styles.spacer} />
      </View>
      <Text
        style={styles.label}
        numberOfLines={1}
      >
        Now
      </Text>
      <View style={styles.rule} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, height: 32 },
  time: { width: 52, flexShrink: 0, color: NOW_COLOR, fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  rail: { width: 24, alignSelf: 'stretch', alignItems: 'center' },
  line: { flex: 1, width: 2, backgroundColor: Colors.border.default },
  lineHidden: { backgroundColor: 'transparent' },
  dot: { width: 14, height: 14, borderRadius: 7, backgroundColor: NOW_COLOR },
  spacer: { flex: 1 },
  label: { marginLeft: 8, color: NOW_COLOR, fontSize: 13, fontWeight: '700', flexShrink: 0 },
  rule: { flex: 1, height: 1, marginLeft: 8, backgroundColor: NOW_COLOR, opacity: 0.4 },
});
