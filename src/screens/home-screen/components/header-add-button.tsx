import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';

interface HeaderAddButtonProps {
  label: string;
  onPress: () => void;
}

/** White "+ Add behavior" button in the Routines header on wide windows (the floating one stays on phones). */
export function HeaderAddButton({ label, onPress }: HeaderAddButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Add behavior"
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Ionicons
        name="add"
        size={22}
        color={Colors.bg.black}
      />
      <Text
        style={styles.label}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 38,
    paddingLeft: 10,
    paddingRight: 16,
    borderRadius: 19,
    backgroundColor: Colors.text.primary,
    marginHorizontal: 4,
  },
  pressed: {
    opacity: 0.85,
  },
  label: {
    color: Colors.bg.black,
    fontSize: 15,
    fontWeight: '600',
  },
});
