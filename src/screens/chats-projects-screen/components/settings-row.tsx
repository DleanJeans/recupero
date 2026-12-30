import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';

interface SettingsRowProps {
  label: string;
  hint: string;
  /** A letter on a coloured tile at the start. */
  letter?: string;
  color?: string;
  first?: boolean;
  /** Shown at the end, e.g. a switch. */
  children?: React.ReactNode;
  /** Makes the whole row a button, with a chevron or `action` at the end. */
  onPress?: () => void;
  /** Words on the pill at the end, in place of the chevron. */
  action?: string;
}

/** One row of the Chats and projects cards: a tile, a label with a hint, and a switch, chevron or pill. */
export function SettingsRow({ label, hint, letter, color, first, children, onPress, action }: SettingsRowProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.row, !first && styles.divider, pressed && styles.pressed]}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
    >
      {letter ? (
        <View style={[styles.tile, { backgroundColor: color }]}>
          <Text style={styles.letter}>{letter}</Text>
        </View>
      ) : null}
      <View style={styles.text}>
        <Text
          style={styles.label}
          numberOfLines={1}
        >
          {label}
        </Text>
        <Text
          style={styles.hint}
          numberOfLines={1}
        >
          {hint}
        </Text>
      </View>
      {children}
      {action ? (
        <View style={styles.pill}>
          <Text
            style={styles.pillText}
            numberOfLines={1}
          >
            {action}
          </Text>
        </View>
      ) : onPress ? (
        <Ionicons
          name="chevron-forward"
          size={18}
          color={Colors.text.faint}
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingVertical: 8 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border.default },
  pressed: { opacity: 0.7 },
  tile: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  letter: { color: Colors.text.primary, fontSize: 15, fontWeight: '700' },
  text: { flex: 1, minWidth: 0, gap: 1 },
  label: { color: Colors.text.white, fontSize: 15, fontWeight: '600' },
  hint: { color: Colors.text.muted, fontSize: 12 },
  pill: { flexShrink: 0, backgroundColor: Colors.bg.input, borderRadius: 9, paddingHorizontal: 11, paddingVertical: 8 },
  pillText: { color: Colors.text.secondary, fontSize: 13, fontWeight: '600' },
});
