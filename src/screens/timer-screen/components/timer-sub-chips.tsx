import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Text } from '../../../components/text';
import { useTimerStore } from '../../../store/timer-store';
import type { BehaviorEntry } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { getSubBehaviors, getSubColor } from '../../../utils/sub-behavior-utils';
import { resolveTimerSubId } from '../../../utils/timer-utils';

interface Props {
  behavior: BehaviorEntry;
  /** Picks a sub; time already on the clock is saved for the previous one. */
  onSwitchSub: (subId: string) => void;
}

/** One chip per sub-behavior: pick what the time on the clock is for. Only the picked chip shows its name. */
export function TimerSubChips({ behavior, onSwitchSub }: Props) {
  const timerSubId = useTimerStore(state => state.subId);
  const subs = getSubBehaviors(behavior);
  if (subs.length === 0) return null;
  const selectedId = resolveTimerSubId(behavior, timerSubId);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      style={styles.scroll}
    >
      <Text
        style={styles.label}
        numberOfLines={1}
      >
        For
      </Text>
      {subs.map(sub => {
        const selected = sub.id === selectedId;
        const color = getSubColor(behavior, sub.id);
        return (
          <Pressable
            key={sub.id}
            style={[styles.chip, selected && { borderColor: color, backgroundColor: `${color}24` }]}
            onPress={() => onSwitchSub(sub.id)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={sub.name}
          >
            {sub.icon ? (
              <AppIcon
                value={sub.icon}
                size={16}
              />
            ) : (
              <View style={[styles.dot, { backgroundColor: color }]} />
            )}
            {selected && (
              <Text
                style={[styles.chipText, { color }]}
                numberOfLines={1}
              >
                {sub.name}
              </Text>
            )}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 0,
  },
  row: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  label: {
    color: Colors.text.muted,
    fontSize: 13,
    fontWeight: '600',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 12,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
