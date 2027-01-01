import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SegmentedControl } from '../../../components/segmented-control';
import { Text } from '../../../components/text';
import { useScreenUiStore } from '../../../store/screen-ui-store';
import { Colors } from '../../../utils/colors';
import type { ProjectTimeRange, ProjectTimeSpan } from '../../../utils/project-time-utils';

const RANGES: { id: ProjectTimeRange; label: string }[] = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: '7 days' },
  { id: 'month', label: 'Month' },
  { id: 'all', label: 'All time' },
];

interface Props {
  span: ProjectTimeSpan;
  /** Start of the first log: there is nothing before it. */
  firstTs: number | undefined;
}

/** Picks the dates: Day, 7 days, Month or All time, with arrows to go back and forth. */
export function ProjectTimeRangeBar({ span, firstTs }: Props) {
  const range = useScreenUiStore(state => state.projectTimeRange);
  const offset = useScreenUiStore(state => state.projectTimeOffset);
  const setRange = useScreenUiStore(state => state.setProjectTimeRange);
  const arrow = (step: -1 | 1) => {
    const disabled = step === 1 ? offset >= 0 : firstTs == null || span.from <= firstTs;
    return (
      <Pressable
        onPress={() => setRange(range, offset + step)}
        style={({ pressed }) => [styles.arrow, disabled && styles.arrowOff, pressed && styles.pressed]}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={step === 1 ? 'Later' : 'Earlier'}
        accessibilityState={{ disabled }}
      >
        <Ionicons
          name={step === 1 ? 'chevron-forward' : 'chevron-back'}
          size={20}
          color={Colors.text.primary}
        />
      </Pressable>
    );
  };
  return (
    <View style={styles.container}>
      <SegmentedControl
        options={RANGES}
        value={range}
        onChange={next => setRange(next, 0)}
        fit
      />
      {range === 'all' ? (
        <Text style={styles.since}>{span.title}</Text>
      ) : (
        <View style={styles.dates}>
          {arrow(-1)}
          <Text
            style={styles.title}
            numberOfLines={1}
          >
            {span.title}
          </Text>
          {arrow(1)}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  dates: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  arrow: {
    width: 44,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.bg.input,
  },
  arrowOff: { opacity: 0.3 },
  pressed: { opacity: 0.7 },
  title: { flex: 1, textAlign: 'center', color: Colors.text.primary, fontSize: 15, fontWeight: '600' },
  since: { textAlign: 'center', color: Colors.text.muted, fontSize: 13, lineHeight: 20 },
});
