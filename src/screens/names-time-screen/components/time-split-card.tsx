import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import type { TimePart } from '../../../utils/name-tracking-utils';
import { SUB_NO_XP_COLOR } from '../../../utils/sub-behavior-utils';
import { formatSessionLength } from '../../../utils/time-utils';

interface TimeSplitCardProps {
  title: string;
  letter: string;
  color: string;
  parts: TimePart[];
  /** Shown when there is no time. */
  empty: string;
}

/** The time in a pair of apps as one split bar, with a line per project or person. */
export function TimeSplitCard({ title, letter, color, parts, empty }: TimeSplitCardProps) {
  const total = parts.reduce((sum, part) => sum + part.ms, 0);
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={[styles.tile, { backgroundColor: color }]}>
          <Text style={styles.letter}>{letter}</Text>
        </View>
        <Text
          style={styles.title}
          numberOfLines={1}
        >
          {title}
        </Text>
        {total > 0 ? (
          <Text
            style={styles.value}
            numberOfLines={1}
          >
            {formatSessionLength(total)}
          </Text>
        ) : null}
      </View>
      {total > 0 ? (
        <View style={styles.bar}>
          {parts.map(part => (
            <View
              key={part.key}
              style={{ flexGrow: part.ms, flexBasis: 0, backgroundColor: part.color ?? SUB_NO_XP_COLOR }}
            />
          ))}
        </View>
      ) : (
        <Text style={styles.empty}>{empty}</Text>
      )}
      {parts.map(part => (
        <View
          key={part.key}
          style={styles.line}
        >
          <View style={[styles.dot, { backgroundColor: part.color ?? SUB_NO_XP_COLOR }]} />
          <Text
            style={styles.label}
            numberOfLines={1}
          >
            {part.label}
          </Text>
          <Text
            style={styles.value}
            numberOfLines={1}
          >
            {formatSessionLength(part.ms)}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: Colors.bg.primary, borderRadius: 12, padding: 12, gap: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tile: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  letter: { color: Colors.text.primary, fontSize: 15, fontWeight: '700' },
  title: { flex: 1, minWidth: 0, color: Colors.text.white, fontSize: 15, fontWeight: '600' },
  value: { flexShrink: 0, minWidth: 40, textAlign: 'right', color: Colors.text.white, fontSize: 13, fontWeight: '700' },
  bar: { flexDirection: 'row', gap: 2, height: 12, borderRadius: 6, overflow: 'hidden', marginVertical: 4 },
  empty: { color: Colors.text.muted, fontSize: 13 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  label: { flex: 1, minWidth: 0, color: Colors.text.secondary, fontSize: 14 },
});
