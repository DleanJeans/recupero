import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { KeyHint } from '../../../components/key-hint';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';

interface Props {
  onPress: () => void;
  disabled?: boolean;
  /** Shortcut text such as "Ctrl S"; shown on hover or while Ctrl is held. */
  shortcut: string;
  ctrlHeld: boolean;
}

/** Web landscape: the labelled "Save for later" button next to Log. */
export function BehaviorSaveLaterButton({ onPress, disabled, shortcut, ctrlHeld }: Props) {
  const [hovered, setHovered] = useState(false);
  return (
    <Pressable
      style={({ pressed }) => [styles.button, pressed && styles.pressed, disabled && styles.disabled]}
      onPress={onPress}
      disabled={disabled}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      accessibilityRole="button"
      accessibilityLabel="Save for later"
    >
      <Ionicons
        name="bookmark-outline"
        size={18}
        color={Colors.text.primary}
      />
      <Text
        style={styles.label}
        numberOfLines={1}
      >
        Save for later
      </Text>
      <KeyHint
        label={shortcut}
        visible={hovered || ctrlHeld}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: Colors.bg.input,
    flexShrink: 0,
  },
  label: { color: Colors.text.primary, fontSize: 15, fontWeight: '600' },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.4 },
});
