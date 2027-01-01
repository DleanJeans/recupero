import React from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Text } from '../../../components/text';
import type { BehaviorEntry } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { formatVotes } from '../../../utils/identity-utils';

export interface VoteFilter {
  /** Id of the behaviour or target. */
  id: string;
  icon: BehaviorEntry['icon'];
  name: string;
  count: number;
}

interface Props {
  total: number;
  filters: readonly VoteFilter[];
  /** Behaviour shown on its own. Undefined = all. */
  selectedId?: string;
  onSelect: (behaviorId: string | undefined) => void;
}

/** "All 52 votes", then one chip per behaviour with how many votes it gave. */
export function VoteFilterChips({ total, filters, selectedId, onSelect }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.row}
    >
      <Pressable
        style={[styles.chip, !selectedId && styles.chipOn]}
        onPress={() => onSelect(undefined)}
        accessibilityRole="button"
        accessibilityState={{ selected: !selectedId }}
      >
        <Text style={[styles.label, !selectedId && styles.labelOn]}>All {formatVotes(total)}</Text>
      </Pressable>
      {filters.map(({ id, icon, name, count }) => {
        const selected = id === selectedId;
        return (
          <Pressable
            key={id}
            style={[styles.chip, selected && styles.chipOn]}
            onPress={() => onSelect(selected ? undefined : id)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`${name}, ${formatVotes(count)}`}
          >
            <AppIcon
              value={icon}
              fallback="⏱️"
              size={15}
            />
            <Text
              style={[styles.label, selected && styles.labelOn]}
              numberOfLines={1}
            >
              {name} {count}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, marginHorizontal: -16 },
  row: { gap: 8, paddingHorizontal: 16, paddingBottom: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 13,
    borderRadius: 18,
    backgroundColor: Colors.bg.input,
  },
  chipOn: { backgroundColor: Colors.text.primary },
  label: { color: Colors.text.secondary, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  labelOn: { color: Colors.bg.black },
});
