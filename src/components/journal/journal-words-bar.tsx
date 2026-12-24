import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../../utils/colors';
import { JOURNAL_FIRST_STAR_WORDS } from '../../utils/journal-utils';

interface JournalWordsBarProps {
  words: number;
  goal: number;
}

/** Words toward the daily goal, with a tick at the first star. Green once the goal is reached. */
export function JournalWordsBar({ words, goal }: JournalWordsBarProps) {
  return (
    <View style={styles.track}>
      <View style={[styles.fill, words >= goal && styles.done, { width: `${Math.min(100, (words / goal) * 100)}%` }]} />
      {goal > JOURNAL_FIRST_STAR_WORDS && (
        <View style={[styles.tick, { left: `${(JOURNAL_FIRST_STAR_WORDS / goal) * 100}%` }]} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: 4, backgroundColor: Colors.bg.input },
  fill: { height: 8, borderRadius: 4, backgroundColor: Colors.metadataBar[5] },
  done: { backgroundColor: Colors.type.desirable },
  tick: { position: 'absolute', top: -2, width: 2, height: 12, backgroundColor: Colors.text.faint },
});
