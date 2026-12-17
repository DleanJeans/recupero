import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useWakeBonusSheetStore } from '../store/wake-bonus-sheet-store';
import { formatWakeMultiplier, getWakeTone, WAKE_TONE_COLORS } from '../utils/wake-bonus-utils';
import { Text } from './text';

interface Props {
  multiplier: number;
  /** Shown instead of "×1.80", e.g. "+20 Bonus XP". The colour still follows the multiplier. */
  label?: string;
  size?: 'sm' | 'md';
  /** Time the explainer opens on when tapped (a log's time). Default now. */
  at?: number;
}

/** Wake-up bonus chip: sun icon and multiplier, coloured by how much is left. Tap opens the explainer. */
export function WakeBonusChip({ multiplier, label, size = 'md', at }: Props) {
  const open = useWakeBonusSheetStore(s => s.open);
  const { bg, fg } = WAKE_TONE_COLORS[getWakeTone(multiplier)];
  const small = size === 'sm';
  const text = label ?? formatWakeMultiplier(multiplier);
  return (
    <Pressable
      style={({ pressed }) => [styles.chip, small && styles.chipSm, { backgroundColor: bg }, pressed && styles.pressed]}
      onPress={() => open(at)}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={`Wake-up bonus ${text}`}
    >
      <Ionicons
        name="sunny-outline"
        size={small ? 11 : 14}
        color={fg}
      />
      <Text
        style={[styles.text, small && styles.textSm, { color: fg }]}
        numberOfLines={1}
      >
        {text}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 99,
    paddingLeft: 7,
    paddingRight: 9,
    paddingVertical: 4,
    flexShrink: 0,
    minWidth: 58,
    justifyContent: 'center',
  },
  chipSm: { paddingLeft: 5, paddingRight: 7, paddingVertical: 2, minWidth: 48, gap: 3 },
  pressed: { opacity: 0.7 },
  text: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'], flexShrink: 0 },
  textSm: { fontSize: 11 },
});
