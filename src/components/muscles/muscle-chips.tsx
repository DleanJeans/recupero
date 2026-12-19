import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Muscle } from '../../types/behavior';
import { Colors } from '../../utils/colors';
import { MUSCLES } from '../../utils/muscle-utils';
import { Text } from '../text';

interface MuscleChipsProps {
  value: readonly Muscle[];
  onToggle: (muscle: Muscle) => void;
}

/** Tappable chips for every muscle group, picked ones in blue. Stateless. */
export function MuscleChips({ value, onToggle }: MuscleChipsProps) {
  return (
    <View style={styles.chips}>
      {MUSCLES.map(muscle => {
        const on = value.includes(muscle.id);
        return (
          <Pressable
            key={muscle.id}
            style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && styles.pressed]}
            onPress={() => onToggle(muscle.id)}
            accessibilityRole="checkbox"
            accessibilityLabel={muscle.label}
            accessibilityState={{ checked: on }}
          >
            <Text
              style={[styles.text, on && styles.textOn]}
              numberOfLines={1}
            >
              {muscle.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    minHeight: 34,
    paddingHorizontal: 11,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: Colors.border.default,
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: '#13314f', borderColor: '#13314f' },
  pressed: { opacity: 0.7 },
  text: { color: Colors.text.muted, fontSize: 13, fontWeight: '600' },
  textOn: { color: '#8cc8ff' },
});
