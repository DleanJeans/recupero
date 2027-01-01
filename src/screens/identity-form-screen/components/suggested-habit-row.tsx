import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import type { SuggestedHabit } from '../../../utils/identity-answer-utils';

interface Props {
  habit: SuggestedHabit;
  onToggle: () => void;
}

/** A habit from Google that no behaviour matches. Tapped, it is created together with the identity. */
export function SuggestedHabitRow({ habit: { name, type, on }, onToggle }: Props) {
  const bad = type === 'undesirable';
  return (
    <Pressable
      style={({ pressed }) => [styles.row, on && styles.rowOn, pressed && styles.pressed]}
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityLabel={`Create ${name}`}
      accessibilityState={{ checked: on }}
    >
      <View style={styles.texts}>
        <Text
          style={styles.name}
          numberOfLines={1}
        >
          {name}
        </Text>
        <Text style={styles.hint}>
          {on
            ? `New ${bad ? 'bad habit to resist' : 'behavior'}, made with the identity`
            : 'Not in Recupero yet. Tap to create it.'}
        </Text>
      </View>
      <Ionicons
        name={on ? 'checkmark-circle' : 'add'}
        size={24}
        color={on ? Colors.type.desirable : Colors.text.secondary}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.border.light,
  },
  rowOn: { borderStyle: 'solid', borderColor: Colors.bg.card, backgroundColor: Colors.bg.card },
  pressed: { opacity: 0.7 },
  texts: { flex: 1, minWidth: 0 },
  name: { color: Colors.text.primary, fontSize: 16, fontWeight: '600' },
  hint: { color: Colors.text.light, fontSize: 13 },
});
