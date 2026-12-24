import React from 'react';
import { StyleSheet, View } from 'react-native';
import { JournalStars } from '../../../components/journal/journal-stars';
import { JournalWordsBar } from '../../../components/journal/journal-words-bar';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import { JOURNAL_FIRST_STAR_WORDS } from '../../../utils/journal-utils';
import { formatSessionLength } from '../../../utils/time-utils';

interface JournalProgressProps {
  words: number;
  goal: number;
  streak: number;
  writingMs: number;
  isToday: boolean;
}

/** Words so far, stars, and what keeps the days in a row going. */
export function JournalProgress({ words, goal, streak, writingMs, isToday }: JournalProgressProps) {
  const time = writingMs >= 60_000 ? formatSessionLength(writingMs) : undefined;
  const days = streak > 0 ? `${streak} day${streak === 1 ? '' : 's'} in a row` : undefined;
  const missing = JOURNAL_FIRST_STAR_WORDS - words;
  const note =
    isToday && missing > 0 && streak > 0
      ? `${missing} more words for day ${streak + 1}`
      : [isToday ? days : undefined, time].filter(Boolean).join(' · ');

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Text
          style={styles.count}
          numberOfLines={1}
        >
          <Text style={styles.words}>{words}</Text>
          {` of ${goal} words`}
        </Text>
        <JournalStars
          words={words}
          goal={goal}
        />
        <Text
          style={styles.note}
          numberOfLines={1}
        >
          {note}
        </Text>
      </View>
      <JournalWordsBar
        words={words}
        goal={goal}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 10, gap: 7 },
  row: { flexDirection: 'row', alignItems: 'baseline', gap: 9 },
  count: { color: Colors.text.muted, fontSize: 13, flexShrink: 0 },
  words: { color: Colors.text.primary, fontSize: 16, fontWeight: '700' },
  note: { flex: 1, color: Colors.text.muted, fontSize: 12, textAlign: 'right' },
});
