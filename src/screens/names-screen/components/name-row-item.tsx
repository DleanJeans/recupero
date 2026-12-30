import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import type { MatchedNameRow } from '../../../hooks/use-name-rows';
import { Colors } from '../../../utils/colors';
import { formatSessionLength } from '../../../utils/time-utils';

interface NameRowItemProps {
  row: MatchedNameRow;
  first: boolean;
  onPress: () => void;
}

/** A name with where it was seen, its time this week, and what it is matched to. */
export function NameRowItem({ row, first, onPress }: NameRowItemProps) {
  const ignored = row.target?.type === 'ignored';
  return (
    <Pressable
      style={({ pressed }) => [styles.row, !first && styles.divider, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${row.name}, ${row.matchLabel ?? 'not matched'}`}
    >
      <View style={styles.text}>
        <Text
          style={styles.name}
          numberOfLines={1}
        >
          {row.name}
        </Text>
        <Text
          style={styles.detail}
          numberOfLines={1}
        >
          {row.ms > 0 ? `${row.seenIn} · ${formatSessionLength(row.ms)} this week` : 'Not seen this week'}
        </Text>
      </View>
      <View style={[styles.chip, row.target ? (ignored ? undefined : styles.matched) : styles.fresh]}>
        <Text
          style={[styles.chipText, ignored && styles.ignoredText]}
          numberOfLines={1}
        >
          {row.matchLabel ?? 'Match'}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingVertical: 8 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border.default },
  pressed: { opacity: 0.7 },
  text: { flex: 1, minWidth: 0, gap: 1 },
  name: { color: Colors.text.white, fontSize: 15, fontWeight: '600' },
  detail: { color: Colors.text.muted, fontSize: 12 },
  chip: {
    flexShrink: 0,
    maxWidth: 150,
    minHeight: 36,
    justifyContent: 'center',
    borderRadius: 9,
    paddingHorizontal: 11,
    backgroundColor: Colors.bg.input,
  },
  fresh: { backgroundColor: Colors.typeBtn.neutral },
  matched: { backgroundColor: Colors.typeBtn.desirable },
  chipText: { color: Colors.text.white, fontSize: 13, fontWeight: '600' },
  ignoredText: { color: Colors.text.muted },
});
