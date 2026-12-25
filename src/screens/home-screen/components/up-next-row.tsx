import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import type { BehaviorEntry } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';

interface Props {
  behavior: BehaviorEntry;
  /** "After Dinner", or "At 7:20 PM" while it isn't up yet. */
  detail: string;
  /** Not up yet: a quieter button. */
  waiting: boolean;
  timed: boolean;
  onDo: () => void;
  onOpen: () => void;
  onSkip: () => void;
}

/** One behaviour in Up next: tap for its log form, or Start / Log, or skip it. */
export function UpNextRow({ behavior, detail, waiting, timed, onDo, onOpen, onSkip }: Props) {
  const action = timed ? 'Start' : 'Log';
  const actionColor = waiting ? WAITING_TEXT : Colors.bg.black;
  return (
    <View style={styles.row}>
      <Pressable
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${behavior.name}, ${detail}`}
        accessibilityHint="Opens its log form"
      >
        <BehaviorIcon
          behavior={behavior}
          size={22}
        />
        <View style={styles.texts}>
          <Text
            style={styles.name}
            numberOfLines={1}
          >
            {behavior.name}
          </Text>
          <Text
            style={styles.detail}
            numberOfLines={1}
          >
            {detail}
          </Text>
        </View>
      </Pressable>
      <Pressable
        style={({ pressed }) => [styles.action, waiting && styles.actionWaiting, pressed && styles.pressed]}
        onPress={onDo}
        accessibilityRole="button"
        accessibilityLabel={`${action} ${behavior.name}`}
      >
        <Ionicons
          name={timed ? 'play' : 'checkmark'}
          size={15}
          color={actionColor}
        />
        <Text
          style={[styles.actionText, { color: actionColor }]}
          numberOfLines={1}
        >
          {action}
        </Text>
      </Pressable>
      <Button
        variant="icon"
        style={styles.skip}
        onPress={onSkip}
        accessibilityLabel={`Skip ${behavior.name}`}
      >
        <Ionicons
          name="close"
          size={18}
          color={Colors.text.light}
        />
      </Button>
    </View>
  );
}

const WAITING_TEXT = '#d4e8d9';

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 52 },
  main: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  texts: { flex: 1, minWidth: 0 },
  name: { color: Colors.text.primary, fontSize: 15, fontWeight: '700' },
  detail: { color: '#a9b8ad', fontSize: 12 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
    minHeight: 40,
    marginLeft: 10,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: Colors.type.desirable,
  },
  actionWaiting: { backgroundColor: '#2b3a30' },
  actionText: { fontSize: 13, fontWeight: '700', flexShrink: 0 },
  skip: { justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
