import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Colors } from '../utils/colors';
import { Text } from './text';

interface SheetOptionProps {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  hint?: string;
  danger?: boolean;
  onPress: () => void;
}

export function SheetOption({ icon, label, hint, danger = false, onPress }: SheetOptionProps) {
  const color = danger ? Colors.type.undesirable : Colors.text.primary;
  return (
    <Pressable
      style={({ pressed }) => [styles.option, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons
        name={icon}
        size={20}
        color={color}
      />
      <View style={styles.optionText}>
        <Text style={[styles.optionLabel, { color }]}>{label}</Text>
        {hint ? <Text style={styles.optionHint}>{hint}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 52,
    paddingHorizontal: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border.default,
  },
  optionText: {
    flex: 1,
    paddingVertical: 10,
  },
  optionLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  optionHint: {
    color: Colors.text.muted,
    fontSize: 12,
    marginTop: 2,
  },
  pressed: {
    opacity: 0.6,
  },
});
