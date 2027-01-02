import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SELF_COLOR } from '../../data/parts-guide';
import { Colors } from '../../utils/colors';
import { PART_CHOICE_ON } from '../../utils/part-styles';
import { Text } from '../text';

interface ChoiceChipsProps {
  options: readonly string[];
  isOn: (option: string) => boolean;
  onPress: (option: string) => void;
  small?: boolean;
}

/** Answers to tap, wrapping over as many rows as they need. */
export function ChoiceChips({ options, isOn, onPress, small }: ChoiceChipsProps) {
  return (
    <View style={styles.chips}>
      {options.map(option => {
        const on = isOn(option);
        return (
          <Pressable
            key={option}
            style={({ pressed }) => [styles.chip, small && styles.small, on && styles.on, pressed && styles.pressed]}
            onPress={() => onPress(option)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
          >
            <Text
              style={styles.text}
              numberOfLines={1}
            >
              {option}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  chip: {
    height: 46,
    paddingHorizontal: 14,
    borderRadius: 23,
    borderWidth: 2,
    borderColor: Colors.bg.input,
    backgroundColor: Colors.bg.input,
    justifyContent: 'center',
  },
  small: { height: 44, paddingHorizontal: 12 },
  on: { backgroundColor: PART_CHOICE_ON, borderColor: SELF_COLOR },
  pressed: { opacity: 0.7 },
  text: { color: Colors.text.primary, fontSize: 15 },
});
