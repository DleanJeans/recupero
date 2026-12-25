import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import type { MoodData } from '../../../hooks/use-mood-data';
import { Colors } from '../../../utils/colors';
import { getMoodDayParts, getMoodLevelColor, getMoodLevelEmoji, PATTERN_DAYS } from '../../../utils/mood-utils';
import { MoodSection } from './mood-section';

/** Average mood in the morning, afternoon, evening and at night. */
export function MoodTimesCard({ data }: { data: MoodData }) {
  const { checkIns, levels, now } = data;
  const parts = useMemo(() => getMoodDayParts(checkIns, levels, now), [checkIns, levels, now]);
  return (
    <MoodSection
      title="Time of day"
      detail={`${PATTERN_DAYS} days`}
    >
      <View style={styles.row}>
        {parts.map(({ part, value }) => (
          <View
            key={part.id}
            style={[styles.tile, value != null && { backgroundColor: `${getMoodLevelColor(value)}40` }]}
          >
            <Text style={styles.emoji}>{value != null ? getMoodLevelEmoji(value) : '·'}</Text>
            <Text style={styles.value}>{value != null ? value.toFixed(1) : 'None'}</Text>
            <Text
              style={styles.label}
              numberOfLines={1}
            >
              {part.label}
            </Text>
          </View>
        ))}
      </View>
    </MoodSection>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  tile: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 2,
    backgroundColor: Colors.bg.input,
    borderRadius: 11,
    paddingHorizontal: 4,
    paddingVertical: 9,
  },
  emoji: { color: Colors.text.muted, fontSize: 21 },
  value: { color: Colors.text.primary, fontSize: 13.5, fontWeight: '700' },
  label: { color: Colors.text.secondary, fontSize: 12 },
});
