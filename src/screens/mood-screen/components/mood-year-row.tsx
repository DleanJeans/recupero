import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import type { MoodDay } from '../../../utils/mood-utils';
import { getMoodLevelColor, getMoodLevelName, getMoodMonth } from '../../../utils/mood-utils';

const DAY_SLOTS = 31;

interface MoodYearRowProps {
  year: number;
  /** 0 to 11 */
  month: number;
  days: ReadonlyMap<string, MoodDay>;
  today: string;
  /** The open day, when it is in this month. */
  selected?: string;
  onSelect: (date: string) => void;
}

/** One month of the year view: a small square per day. */
export const MoodYearRow = React.memo(function MoodYearRow({
  year,
  month,
  days,
  today,
  selected,
  onSelect,
}: MoodYearRowProps) {
  const { dates } = getMoodMonth(year, month);
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{new Date(year, month, 1).toLocaleDateString('en-US', { month: 'short' })}</Text>
      {Array.from({ length: DAY_SLOTS }, (_, index) => {
        const date = dates[index];
        const day = date ? days.get(date) : undefined;
        if (!date || date > today) {
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: one slot per day of the month
            <View
              key={index}
              style={[styles.cell, date ? styles.future : styles.none]}
            />
          );
        }
        return (
          <Pressable
            key={date}
            style={[
              styles.cell,
              day && { backgroundColor: getMoodLevelColor(day.value) },
              date === selected && styles.selected,
            ]}
            onPress={() => onSelect(date)}
            accessibilityRole="button"
            accessibilityLabel={`${date}, ${day ? getMoodLevelName(day.value) : 'nothing logged'}`}
          />
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  label: { width: 28, flexShrink: 0, color: Colors.text.muted, fontSize: 11.5 },
  cell: { flex: 1, minWidth: 0, height: 18, borderRadius: 2, backgroundColor: Colors.bg.input },
  none: { backgroundColor: 'transparent' },
  future: { opacity: 0.45 },
  selected: { borderWidth: 2, borderColor: Colors.text.primary },
});
