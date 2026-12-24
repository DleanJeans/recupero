import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Text } from '../../../components/text';
import type { TaskEntry } from '../../../types/task';
import { Colors } from '../../../utils/colors';
import { KeepFocusView } from './keep-focus-view';

interface JournalLineBarProps {
  /** Open task the checkbox line seems to be about. */
  match?: TaskEntry;
  onLink: (task: TaskEntry) => void;
  onCreate: () => void;
}

/** Offers to turn the checkbox line being written into a task. */
export function JournalLineBar({ match, onLink, onCreate }: JournalLineBarProps) {
  return (
    <KeepFocusView style={styles.bar}>
      {match ? (
        <Pressable
          style={({ pressed }) => [styles.button, styles.main, styles.link, pressed && styles.pressed]}
          onPress={() => onLink(match)}
          accessibilityRole="button"
        >
          <Text
            style={styles.mainText}
            numberOfLines={1}
          >
            {`Link to ${match.title}`}
          </Text>
        </Pressable>
      ) : null}
      <Pressable
        style={({ pressed }) => [styles.button, !match && styles.main, pressed && styles.pressed]}
        onPress={onCreate}
        accessibilityRole="button"
      >
        <Text
          style={match ? styles.text : styles.mainText}
          numberOfLines={1}
        >
          Make it a task
        </Text>
      </Pressable>
    </KeepFocusView>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: Colors.bg.darker,
    borderTopWidth: 1,
    borderTopColor: Colors.border.default,
  },
  button: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 19,
    justifyContent: 'center',
    backgroundColor: Colors.bg.input,
    flexShrink: 0,
  },
  main: { backgroundColor: '#173524' },
  link: { flexShrink: 1 },
  pressed: { opacity: 0.7 },
  mainText: { color: '#bbf7d0', fontSize: 13, fontWeight: '600' },
  text: { color: Colors.text.secondary, fontSize: 13, fontWeight: '600' },
});
