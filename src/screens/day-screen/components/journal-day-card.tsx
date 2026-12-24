import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { JournalStars } from '../../../components/journal/journal-stars';
import { Text } from '../../../components/text';
import { useJournal } from '../../../hooks/use-journal';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { STATS_RANGE_GAP, STATS_SIDE_INSET } from '../../../utils/stats-layout-utils';
import { formatSessionLength } from '../../../utils/time-utils';

const BARS_HEIGHT = 32;

interface JournalDayCardProps {
  date: string;
}

/** The journal on the Stats tab: the day's words and the week before it. Opens that day's page. */
export function JournalDayCard({ date }: JournalDayCardProps) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { page, words, goal, days, hidden } = useJournal(date);
  if (hidden) return null;
  const most = Math.max(goal, ...days.map(day => day.words));
  const time = page && page.writingMs >= 60_000 ? ` · ${formatSessionLength(page.writingMs)}` : '';

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={() => navigation.navigate('Journal', { date })}
      accessibilityRole="button"
      accessibilityLabel={`Journal, ${words} of ${goal} words`}
    >
      <Text style={styles.emoji}>📓</Text>
      <View style={styles.text}>
        <View style={styles.valueRow}>
          <Text
            style={styles.value}
            numberOfLines={1}
          >
            {words > 0 ? `${words} words` : 'No page'}
          </Text>
          {words > 0 && (
            <JournalStars
              words={words}
              goal={goal}
            />
          )}
        </View>
        <Text
          style={styles.sub}
          numberOfLines={1}
        >
          {`Journal · goal ${goal}${time}`}
        </Text>
      </View>
      <View style={styles.bars}>
        {days.map(day => (
          <View
            key={day.date}
            style={[
              styles.bar,
              day.words >= goal && styles.barDone,
              { height: Math.max(2, Math.round((day.words / most) * BARS_HEIGHT)) },
            ]}
          />
        ))}
      </View>
      <Ionicons
        name="chevron-forward"
        size={16}
        color={Colors.text.faint}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginHorizontal: STATS_SIDE_INSET,
    marginTop: STATS_RANGE_GAP,
  },
  pressed: { opacity: 0.72 },
  emoji: { fontSize: 22 },
  text: { flex: 1, minWidth: 0 },
  valueRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  value: { color: Colors.text.primary, fontSize: 16, fontWeight: '700' },
  sub: { color: Colors.text.faint, fontSize: 12 },
  bars: { width: 80, height: BARS_HEIGHT, flexDirection: 'row', alignItems: 'flex-end', gap: 3, flexShrink: 0 },
  bar: { flex: 1, borderRadius: 2, backgroundColor: '#3b6675' },
  barDone: { backgroundColor: Colors.type.desirable },
});
