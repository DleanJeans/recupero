import React from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Text } from '../../../components/text';
import type { Person } from '../../../types/person';
import { Colors } from '../../../utils/colors';
import { LINK_TYPE_EMOJIS } from '../../../utils/metadata-link-utils';
import { KeepFocusView } from './keep-focus-view';

interface JournalWordBarProps {
  /** The "him" or "her" just typed. */
  word: string;
  /** People already on the page. */
  people: ReadonlyArray<Person>;
  onPick: (person: Person) => void;
  onOther: () => void;
}

/** Offers who a "him" or "her" stands for, right above the toolbar. */
export function JournalWordBar({ word, people, onPick, onOther }: JournalWordBarProps) {
  return (
    <KeepFocusView style={styles.bar}>
      <Text
        style={styles.title}
        numberOfLines={1}
      >
        {`Link “${word}” to`}
      </Text>
      <ScrollView
        horizontal
        keyboardShouldPersistTaps="always"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {people.map(person => (
          <Pressable
            key={person.id}
            style={({ pressed }) => [styles.pick, pressed && styles.pressed]}
            onPress={() => onPick(person)}
            accessibilityRole="button"
            accessibilityLabel={`Link ${word} to ${person.name}`}
          >
            <AppIcon
              value={person.emoji}
              size={16}
              fallback={LINK_TYPE_EMOJIS.person}
            />
            <Text
              style={styles.name}
              numberOfLines={1}
            >
              {person.name}
            </Text>
          </Pressable>
        ))}
        <Pressable
          style={({ pressed }) => [styles.pick, pressed && styles.pressed]}
          onPress={onOther}
          accessibilityRole="button"
        >
          <Text
            style={styles.name}
            numberOfLines={1}
          >
            Someone else
          </Text>
        </Pressable>
      </ScrollView>
    </KeepFocusView>
  );
}

const styles = StyleSheet.create({
  bar: {
    paddingVertical: 6,
    gap: 4,
    backgroundColor: Colors.bg.darker,
    borderTopWidth: 1,
    borderTopColor: Colors.border.default,
  },
  title: { color: Colors.text.muted, fontSize: 12, paddingHorizontal: 12 },
  row: { gap: 8, paddingHorizontal: 10 },
  pick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border.default,
    backgroundColor: Colors.bg.card,
  },
  pressed: { opacity: 0.7 },
  name: { color: Colors.text.primary, fontSize: 14, fontWeight: '500' },
});
