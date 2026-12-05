import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Text } from '../../../components/text';

interface SectionActionProps {
  label: string;
  onPress: () => void;
  /** Shown filled, e.g. while Edit mode is on. */
  active?: boolean;
  accessibilityLabel?: string;
}

/** Small green text button in a section header, like "+ Step" or "Edit". */
export function SectionAction({ label, onPress, active = false, accessibilityLabel }: SectionActionProps) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={[styles.button, active && styles.active]}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={accessibilityLabel ?? label}
    >
      <Text
        style={[styles.text, active && styles.activeText]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 28, justifyContent: 'center', borderRadius: 6, paddingHorizontal: 2 },
  active: { backgroundColor: '#4ade80', paddingHorizontal: 8 },
  text: { color: '#4ade80', fontSize: 13, fontWeight: '700' },
  activeText: { color: '#111' },
});
