import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import type { MoodData } from '../../../hooks/use-mood-data';
import { Colors } from '../../../utils/colors';
import { getMoodLevelColor, getMoodLevelEmoji, getMoodLevelName, getMoodMonthBefore } from '../../../utils/mood-utils';
import { chunk } from '../../../utils/wide-layout-utils';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

interface MoodMonthGridProps {
  data: MoodData;
  offset: number;
  selected: string;
  onSelect: (date: string) => void;
}

/** A month: each day in the colour and face of its average mood. Tap a day to open it. */
export function MoodMonthGrid({ data, offset, selected, onSelect }: MoodMonthGridProps) {
  const { days, today } = data;
  const { dates, lead } = getMoodMonthBefore(today, offset);
  const cells: Array<string | undefined> = [...Array.from({ length: lead }, () => undefined), ...dates];
  while (cells.length % 7 !== 0) cells.push(undefined);

  return (
    <View style={styles.grid}>
      <View style={styles.week}>
        {WEEKDAYS.map(label => (
          <Text
            key={label}
            style={styles.weekday}
          >
            {label}
          </Text>
        ))}
      </View>
      {chunk(cells, 7).map((week, row) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: weeks are positional
        <View
          key={row}
          style={styles.week}
        >
          {week.map((date, column) => {
            if (!date) {
              return (
                // biome-ignore lint/suspicious/noArrayIndexKey: blanks are positional
                <View
                  key={column}
                  style={styles.blank}
                />
              );
            }
            const day = days.get(date);
            const future = date > today;
            return (
              <Pressable
                key={date}
                style={[
                  styles.cell,
                  day && { backgroundColor: `${getMoodLevelColor(day.value)}55` },
                  date === selected && styles.selected,
                  future && styles.future,
                ]}
                disabled={future}
                onPress={() => onSelect(date)}
                accessibilityRole="button"
                accessibilityLabel={`${date}, ${day ? getMoodLevelName(day.value) : 'nothing logged'}`}
                accessibilityState={{ selected: date === selected, disabled: future }}
              >
                {day ? <Text style={styles.emoji}>{getMoodLevelEmoji(day.value)}</Text> : null}
                <Text style={[styles.date, date === today && styles.dateToday]}>{Number(date.slice(8))}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: 5 },
  week: { flexDirection: 'row', gap: 5 },
  weekday: { flex: 1, color: Colors.text.muted, fontSize: 11.5, textAlign: 'center' },
  blank: { flex: 1 },
  cell: {
    flex: 1,
    minWidth: 0,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: Colors.bg.input,
  },
  selected: { borderColor: Colors.text.primary },
  future: { opacity: 0.35 },
  emoji: { fontSize: 17 },
  date: { color: Colors.text.secondary, fontSize: 11 },
  dateToday: { color: Colors.text.primary, fontWeight: '700' },
});
