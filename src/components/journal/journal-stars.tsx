import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../../utils/colors';
import { getJournalStars } from '../../utils/journal-utils';
import { Text } from '../text';

interface JournalStarsProps {
  words: number;
  goal: number;
}

/** Two stars: the first at 100 words, the second at the daily goal. */
export function JournalStars({ words, goal }: JournalStarsProps) {
  const earned = getJournalStars(words, goal);
  return (
    <View
      style={styles.row}
      accessibilityLabel={`${earned} of 2 stars`}
    >
      {[1, 2].map(star => (
        <Text
          key={star}
          style={[styles.star, star <= earned && styles.earned]}
        >
          ★
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexShrink: 0 },
  star: { color: Colors.star.empty, fontSize: 14 },
  earned: { color: Colors.star.filled },
});
