import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import { formatShortAgo, type RecentFieldValue } from '../../../utils/recent-metadata-values';

interface Props {
  values: RecentFieldValue[];
  current: string;
  onPick: (value: string) => void;
}

/** "Last 35.5 34 36": the values this field had in the latest logs. Tap one to fill the input. */
export function LastValueChips({ values, current, onPick }: Props) {
  if (values.length === 0) return null;
  const now = Date.now();
  return (
    <View style={styles.row}>
      <Text
        style={styles.label}
        numberOfLines={1}
      >
        Last
      </Text>
      {values.map(({ value, at }) => {
        const selected = value === current;
        return (
          <Pressable
            key={value}
            onPress={() => onPick(value)}
            style={[styles.chip, selected && styles.chipSelected]}
            accessibilityRole="button"
            accessibilityLabel={`Use ${value}`}
          >
            <Text
              style={[styles.chipText, selected && styles.chipTextSelected]}
              numberOfLines={1}
            >
              {value}
              <Text style={styles.ago}> {formatShortAgo(at, now)}</Text>
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  label: { color: Colors.text.dim, fontSize: 12 },
  chip: {
    backgroundColor: Colors.bg.input,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  chipSelected: { borderColor: Colors.type.desirable },
  chipText: { color: Colors.text.muted, fontSize: 13 },
  ago: { color: Colors.text.dim, fontSize: 11 },
  chipTextSelected: { color: Colors.type.desirable },
});
