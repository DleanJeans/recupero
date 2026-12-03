import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';

interface PickRowProps {
  label: string;
  value?: string;
  placeholder: string;
  icon?: React.ReactNode;
  onPress: () => void;
}

/** A form row that opens a picker: label on the left, the picked item (or a prompt) on the right. */
export function PickRow({ label, value, placeholder, icon, onPress }: PickRowProps) {
  return (
    <Pressable
      style={styles.row}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value ?? placeholder}`}
    >
      <Text
        style={styles.label}
        numberOfLines={1}
      >
        {label}
      </Text>
      <View style={styles.value}>
        {icon}
        <Text
          style={[styles.valueText, !value && styles.placeholder]}
          numberOfLines={1}
        >
          {value ?? placeholder}
        </Text>
        <Ionicons
          name="chevron-forward"
          size={16}
          color={Colors.text.faint}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 46,
    backgroundColor: Colors.bg.input,
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  label: { color: Colors.text.muted, fontSize: 14, flexShrink: 0 },
  value: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6, minWidth: 0 },
  valueText: { color: Colors.text.primary, fontSize: 14, flexShrink: 1 },
  placeholder: { color: Colors.text.faint },
});
