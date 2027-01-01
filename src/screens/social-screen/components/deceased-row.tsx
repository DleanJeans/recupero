import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { BlackAndWhite } from '../../../components/black-and-white';
import { Text } from '../../../components/text';
import { usePersonLabel } from '../../../hooks/use-person-labels';
import type { Person } from '../../../types/person';
import { Colors } from '../../../utils/colors';
import { describeDeath } from '../../../utils/person-life-utils';

interface DeceasedRowProps {
  person: Person;
  onOpen: () => void;
}

/** Someone who has died: when, and nothing about keeping in touch. */
export function DeceasedRow({ person, onOpen }: DeceasedRowProps) {
  const name = usePersonLabel()(person);
  const detail = describeDeath(person);
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${detail}`}
    >
      <BlackAndWhite
        size={36}
        background={Colors.bg.card}
      >
        <AppIcon
          value={person.emoji}
          size={24}
          boxSize={36}
          imageRadius={18}
        />
      </BlackAndWhite>
      <View style={styles.text}>
        <Text
          style={styles.name}
          numberOfLines={1}
        >
          {name}
        </Text>
        <Text
          style={styles.detail}
          numberOfLines={2}
        >
          {detail}
        </Text>
      </View>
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
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pressed: { opacity: 0.6 },
  text: { flex: 1, minWidth: 0, gap: 2 },
  name: { color: Colors.text.primary, fontSize: 15, fontWeight: '600' },
  detail: { color: Colors.text.muted, fontSize: 12 },
});
