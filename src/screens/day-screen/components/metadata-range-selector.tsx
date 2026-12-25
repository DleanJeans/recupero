import React from 'react';
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { Text } from '../../../components/text';
import { type DayMetadataRange, useScreenUiStore } from '../../../store/screen-ui-store';
import { Colors } from '../../../utils/colors';
import { STATS_RANGE_GAP, STATS_SIDE_INSET } from '../../../utils/stats-layout-utils';

const RANGES: { key: DayMetadataRange; label: string }[] = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: '7 days' },
  { key: 'month', label: 'Month' },
];

interface MetadataRangeSelectorProps {
  /** Overrides the full-width row, e.g. a fixed width beside other controls. */
  style?: StyleProp<ViewStyle>;
}

export function MetadataRangeSelector({ style }: MetadataRangeSelectorProps) {
  const range = useScreenUiStore(s => s.dayScreenMetadataRange);
  const setRange = useScreenUiStore(s => s.setDayScreenMetadataRange);

  return (
    <View style={[styles.track, style]}>
      {RANGES.map(item => {
        const selected = item.key === range;
        return (
          <Pressable
            key={item.key}
            style={[styles.segment, selected && styles.selectedSegment]}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => setRange(item.key)}
          >
            <Text style={[styles.text, selected && styles.selectedText]}>{item.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: Colors.bg.card,
    borderRadius: 10,
    padding: 3,
    marginHorizontal: STATS_SIDE_INSET,
    marginTop: STATS_RANGE_GAP,
    marginBottom: 10,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 34,
    borderRadius: 8,
  },
  selectedSegment: {
    backgroundColor: Colors.bg.elevated,
  },
  text: {
    color: Colors.text.faint,
    fontSize: 13,
    fontWeight: '700',
  },
  selectedText: {
    color: Colors.text.primary,
  },
});
