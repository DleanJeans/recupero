import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useJournal } from '../../hooks/use-journal';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { Text } from '../text';
import { JournalStars } from './journal-stars';
import { JournalWordsBar } from './journal-words-bar';

/** Today's journal page on the Cues tab, under the check-in. Not shown while private behaviors are hidden. */
export function JournalCard() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { words, goal, streak, hidden } = useJournal();
  if (hidden) return null;
  const days = `${streak} day${streak === 1 ? '' : 's'} in a row`;

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={() => navigation.navigate('Journal')}
      accessibilityRole="button"
      accessibilityLabel={`Journal, ${words} of ${goal} words today, ${days}`}
    >
      <View style={styles.top}>
        <Text style={styles.emoji}>📓</Text>
        <Text style={styles.title}>Journal</Text>
        <JournalStars
          words={words}
          goal={goal}
        />
        <Ionicons
          name="chevron-forward"
          size={16}
          color={Colors.text.faint}
        />
      </View>
      <Text
        style={styles.sub}
        numberOfLines={1}
      >
        {words > 0 ? `${words} of ${goal} words today` : "Today's page is empty"}
        {streak > 0 ? ` · ${days}` : ''}
      </Text>
      <JournalWordsBar
        words={words}
        goal={goal}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.bg.darker,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 13,
    paddingVertical: 11,
    gap: 8,
  },
  pressed: { opacity: 0.72 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  emoji: { fontSize: 20 },
  title: { flex: 1, color: Colors.text.primary, fontSize: 15, fontWeight: '700' },
  sub: { color: Colors.text.muted, fontSize: 12 },
});
