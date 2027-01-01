import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';

interface Chip {
  /** Undefined = All. */
  id?: string;
  label: string;
  count: number;
}

interface Props {
  chips: Chip[];
  selectedId?: string;
  onSelect: (id: string | undefined) => void;
}

/** "All", then one chip per family side and group, each with how many there are to reach out to. */
export function ReachOutChips({ chips, selectedId, onSelect }: Props) {
  return (
    <View style={styles.row}>
      {chips.map(({ id, label, count }) => {
        const selected = id === selectedId;
        return (
          <Pressable
            key={id ?? 'all'}
            style={[styles.chip, selected && styles.chipOn]}
            onPress={() => onSelect(selected ? undefined : id)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`${label}, ${count} to reach out to`}
          >
            <Text
              style={[styles.label, styles.name, selected && styles.labelOn]}
              numberOfLines={1}
            >
              {label}
            </Text>
            <Text
              style={[styles.label, selected && styles.labelOn]}
              numberOfLines={1}
            >
              {count}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    backgroundColor: Colors.bg.input,
  },
  chipOn: { backgroundColor: Colors.text.primary },
  label: { color: Colors.text.secondary, fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  name: { flexShrink: 1 },
  labelOn: { color: Colors.bg.black },
});
