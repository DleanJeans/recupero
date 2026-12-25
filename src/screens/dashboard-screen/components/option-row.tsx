import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import type { IconValue } from '../../../utils/icon-utils';

interface OptionRowProps {
  icon: IconValue;
  label: string;
  selected: boolean;
  /** 'radio' for one of a list, 'checkbox' for several. */
  role?: 'radio' | 'checkbox';
  onPress: () => void;
}

/** One choice in a widget's options, with a check when it is picked. */
export function OptionRow({ icon, label, selected, role = 'radio', onPress }: OptionRowProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
    >
      <AppIcon
        value={icon}
        size={18}
      />
      <Text
        style={[styles.label, !selected && styles.labelOff]}
        numberOfLines={1}
      >
        {label}
      </Text>
      {selected && (
        <Ionicons
          name="checkmark"
          size={20}
          color={Colors.text.primary}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  pressed: { opacity: 0.6 },
  label: { flex: 1, color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
  labelOff: { color: Colors.text.light },
});
