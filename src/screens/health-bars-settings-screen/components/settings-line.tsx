import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';

interface SettingsLineProps {
  label: string;
  hint?: string;
  value: string;
  tone?: 'heal' | 'hurt';
  /** First in its card, so no line above it. */
  first?: boolean;
  /** Set when the value can be changed. */
  onPress?: () => void;
}

/** One setting: its name and what it means on the left, its value on the right. */
export function SettingsLine({ label, hint, value, tone, first, onPress }: SettingsLineProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.row, first && styles.first, pressed && styles.pressed]}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={onPress ? `${label}, ${value}, tap to change` : undefined}
    >
      <View style={styles.labels}>
        <Text style={styles.label}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      <Text
        style={[styles.value, tone === 'heal' && styles.heal, tone === 'hurt' && styles.hurt]}
        numberOfLines={1}
      >
        {value}
        {onPress ? <Text style={styles.chevron}> ›</Text> : null}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border.light,
  },
  first: { borderTopWidth: 0 },
  pressed: { opacity: 0.7 },
  labels: { flex: 1, gap: 2 },
  label: { color: Colors.text.primary, fontSize: 14 },
  hint: { color: Colors.text.muted, fontSize: 12, lineHeight: 16 },
  value: {
    flexShrink: 0,
    minWidth: 40,
    textAlign: 'right',
    color: Colors.text.secondary,
    fontSize: 14,
    fontWeight: '700',
  },
  heal: { color: Colors.type.desirable },
  hurt: { color: Colors.type.undesirable },
  chevron: { color: Colors.text.muted },
});
