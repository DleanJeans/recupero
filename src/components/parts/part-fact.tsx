import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Colors } from '../../utils/colors';
import { Text } from '../text';

interface PartFactProps {
  label: string;
  /** What the part said. */
  value?: string;
  children?: React.ReactNode;
  half?: boolean;
}

/** One card on a part's page: a small label with its answer, or rows under it. */
export function PartFact({ label, value, children, half }: PartFactProps) {
  return (
    <View style={[styles.fact, half && styles.half]}>
      <Text style={styles.label}>{label}</Text>
      {value ? <Text style={styles.value}>{value}</Text> : null}
      {children}
    </View>
  );
}

interface PartFactRowProps {
  label: string;
  /** Shown before the label. */
  icon?: React.ReactNode;
  /** At the right, on one line. */
  value?: string;
  onPress?: () => void;
}

/** A row inside a fact that opens something. */
export function PartFactRow({ label, icon, value, onPress }: PartFactRowProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
    >
      {icon}
      <Text style={styles.rowLabel}>{label}</Text>
      {value ? (
        <Text
          style={styles.rowValue}
          numberOfLines={1}
        >
          {value}
        </Text>
      ) : null}
      <Ionicons
        name="chevron-forward"
        size={17}
        color={Colors.text.muted}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fact: { backgroundColor: Colors.bg.card, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14 },
  half: { flex: 1, flexBasis: 0, minWidth: 0 },
  label: { color: Colors.text.light, fontSize: 14, lineHeight: 19, marginBottom: 2 },
  value: { color: Colors.text.primary, fontSize: 16, lineHeight: 23 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  pressed: { opacity: 0.6 },
  rowLabel: { flex: 1, minWidth: 0, color: Colors.text.primary, fontSize: 16, lineHeight: 22 },
  rowValue: { color: Colors.text.light, fontSize: 14, flexShrink: 0, minWidth: 40, textAlign: 'right' },
});
