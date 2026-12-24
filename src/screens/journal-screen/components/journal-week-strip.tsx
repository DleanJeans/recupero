import { parseISO } from 'date-fns';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import type { JournalDay } from '../../../utils/journal-utils';

interface JournalWeekStripProps {
  days: JournalDay[];
  goal: number;
  selected: string;
  onSelect: (date: string) => void;
}

/** The last seven days as boxes that fill with the words written. Tapping one opens its page. */
export function JournalWeekStrip({ days, goal, selected, onSelect }: JournalWeekStripProps) {
  return (
    <View style={styles.row}>
      {days.map(day => (
        <Pressable
          key={day.date}
          style={({ pressed }) => [styles.day, pressed && styles.pressed]}
          onPress={() => onSelect(day.date)}
          accessibilityRole="button"
          accessibilityLabel={`${day.date}, ${day.words} words`}
          accessibilityState={{ selected: day.date === selected }}
        >
          <View style={[styles.box, day.date === selected && styles.boxSelected]}>
            <View
              style={[
                styles.fill,
                day.words >= goal && styles.fillDone,
                { height: `${Math.min(100, (day.words / goal) * 100)}%` },
              ]}
            />
          </View>
          <Text style={[styles.label, day.date === selected && styles.labelSelected]}>
            {parseISO(day.date).toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 2)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6, paddingHorizontal: 16, paddingBottom: 8 },
  day: { flex: 1, alignItems: 'center', gap: 3 },
  pressed: { opacity: 0.6 },
  box: {
    width: '100%',
    height: 30,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: Colors.bg.input,
    backgroundColor: Colors.bg.input,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  boxSelected: { borderColor: Colors.text.light },
  fill: { backgroundColor: '#3b6675' },
  fillDone: { backgroundColor: '#24603c' },
  label: { color: Colors.text.muted, fontSize: 11 },
  labelSelected: { color: Colors.text.primary },
});
