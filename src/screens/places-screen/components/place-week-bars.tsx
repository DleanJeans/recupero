import { format, parseISO } from 'date-fns';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import { formatPlaceDuration } from '../../../utils/places-screen-utils';

const BAR_HEIGHT = 58;

/** Time at a place on each of the last 7 days; today is brighter. */
export function PlaceWeekBars({ days, dates }: { days: number[]; dates: string[] }) {
  const max = Math.max(1, ...days);
  return (
    <View style={styles.bars}>
      {days.map((minutes, i) => {
        const day = parseISO(dates[i]);
        return (
          <View
            key={dates[i]}
            style={styles.day}
            accessible
            accessibilityLabel={`${format(day, 'EEEE')}: ${formatPlaceDuration(minutes)}`}
          >
            <View
              style={[
                styles.bar,
                { height: minutes ? Math.max(4, (minutes / max) * BAR_HEIGHT) : 2 },
                i === days.length - 1 && styles.today,
              ]}
            />
            <Text style={styles.letter}>{format(day, 'EEEEE')}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, width: 160 },
  day: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  bar: { alignSelf: 'stretch', borderRadius: 4, backgroundColor: '#3d5f7e' },
  today: { backgroundColor: Colors.cue.location },
  letter: { color: Colors.text.muted, fontSize: 12 },
});
