import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import type { NodeConditionKind } from '../../../types/project';
import { Colors } from '../../../utils/colors';
import { CONDITION_KINDS } from '../../../utils/project-utils';

interface KindChipsProps {
  value: NodeConditionKind;
  color: string;
  onChange: (kind: NodeConditionKind) => void;
}

/** "Unlocks when" choices, three to a row. */
export function KindChips({ value, color, onChange }: KindChipsProps) {
  return (
    <View style={styles.grid}>
      {CONDITION_KINDS.map(item => {
        const on = item.kind === value;
        return (
          <Pressable
            key={item.kind}
            style={[styles.chip, on && { borderColor: color, backgroundColor: `${color}22` }]}
            onPress={() => onChange(item.kind)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
          >
            <Text
              style={[styles.label, on && { color }]}
              numberOfLines={1}
            >
              {item.emoji} {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    width: '31.8%',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 4,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.bg.input,
    backgroundColor: Colors.bg.input,
  },
  label: { color: Colors.text.secondary, fontSize: 13 },
});
