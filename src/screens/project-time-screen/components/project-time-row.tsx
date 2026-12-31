import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import { formatHours } from '../../../utils/time-utils';

export interface ProjectTimePart {
  behaviorId: string;
  name: string;
  color: string;
  ms: number;
}

interface Props {
  label: string;
  color: string;
  ms: number;
  /** Time of all projects together. */
  total: number;
  /** Time of the project with the most, which fills the bar's width. */
  max: number;
  /** Its time per behavior. */
  parts: ProjectTimePart[];
  onPress: () => void;
}

/** One project: its total, its share of all time, and a bar split by the behaviors the time came from. */
export function ProjectTimeRow({ label, color, ms, total, max, parts, onPress }: Props) {
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${formatHours(ms)}`}
    >
      <View style={styles.head}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Text
          style={styles.label}
          numberOfLines={1}
        >
          {label}
        </Text>
        <Text
          style={styles.value}
          numberOfLines={1}
        >
          {formatHours(ms)}
        </Text>
        <Text
          style={styles.percent}
          numberOfLines={1}
        >
          {`${Math.round((ms / Math.max(1, total)) * 100)}%`}
        </Text>
      </View>
      <View style={styles.bar}>
        {parts.map(part => (
          <View
            key={part.behaviorId}
            style={[styles.part, { flexGrow: part.ms, backgroundColor: part.color }]}
          />
        ))}
        <View style={{ flexGrow: Math.max(0, max - ms), flexBasis: 0 }} />
      </View>
      <View style={styles.sources}>
        {parts.map(part => (
          <View
            key={part.behaviorId}
            style={styles.source}
          >
            <View style={[styles.swatch, { backgroundColor: part.color }]} />
            <Text
              style={styles.sourceText}
              numberOfLines={1}
            >
              {`${part.name} ${formatHours(part.ms)}`}
            </Text>
          </View>
        ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: Colors.bg.card, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13 },
  pressed: { opacity: 0.7 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  dot: { width: 11, height: 11, borderRadius: 4 },
  label: { flex: 1, minWidth: 0, color: Colors.text.primary, fontSize: 16, fontWeight: '600' },
  value: { flexShrink: 0, color: Colors.text.primary, fontSize: 16, fontWeight: '700' },
  percent: { flexShrink: 0, minWidth: 38, textAlign: 'right', color: Colors.text.muted, fontSize: 13 },
  bar: { flexDirection: 'row', gap: 2, height: 8, marginTop: 10, marginBottom: 8 },
  part: { flexBasis: 0, minWidth: 2, borderRadius: 2 },
  sources: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 2 },
  source: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '100%' },
  swatch: { width: 8, height: 8, borderRadius: 2 },
  sourceText: { flexShrink: 1, color: Colors.text.light, fontSize: 12 },
});
