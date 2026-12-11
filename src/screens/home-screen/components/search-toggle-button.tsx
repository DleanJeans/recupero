import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Colors } from '../../../utils/colors';

interface SearchToggleButtonProps {
  active: boolean;
  onPress: () => void;
}

/** Round Search button in the Routines header on landscape windows; opens the search bar like the phone's floating one. */
export function SearchToggleButton({ active, onPress }: SearchToggleButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={active ? 'Close search' : 'Search'}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Ionicons
        name={active ? 'close' : 'search'}
        size={19}
        color={Colors.text.primary}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.bg.input,
    borderWidth: 1,
    borderColor: Colors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.85,
  },
});
