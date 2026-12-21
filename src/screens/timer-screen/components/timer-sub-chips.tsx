import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Text } from '../../../components/text';
import { useTimerStore } from '../../../store/timer-store';
import type { BehaviorEntry } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { getSubBehaviors, getSubColor } from '../../../utils/sub-behavior-utils';
import { canShowAllSubNames, resolveTimerSubId } from '../../../utils/timer-utils';

interface Props {
  behavior: BehaviorEntry;
  /** Picks a sub; time already on the clock is saved for the previous one. */
  onSwitchSub: (subId: string) => void;
}

/** One chip per sub-behavior: pick what the time on the clock is for. Full names when they all fit on one line, else only the picked chip shows its name. */
export const TimerSubChips = React.memo(function TimerSubChips({ behavior, onSwitchSub }: Props) {
  const timerSubId = useTimerStore(state => state.subId);
  const [availableWidth, setAvailableWidth] = useState(0);
  const [fullWidth, setFullWidth] = useState(0);
  const subs = getSubBehaviors(behavior);
  if (subs.length === 0) return null;
  const selectedId = resolveTimerSubId(behavior, timerSubId);
  const showAll = canShowAllSubNames(fullWidth, availableWidth);
  const renderChips = (all: boolean) =>
    subs.map(sub => {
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
          {(selected || all) && (
            <Text
              style={[styles.chipText, { color: selected ? color : Colors.text.primary }]}
              numberOfLines={1}
            >
              {sub.name}
            </Text>
          )}
        </Pressable>
      );
    });
  return (
    <View onLayout={event => setAvailableWidth(event.nativeEvent.layout.width)}>
      {/* Invisible copy with every name, only to measure how wide the full row would be. */}
      <View
        pointerEvents="none"
        style={styles.measure}
        onLayout={event => setFullWidth(event.nativeEvent.layout.width)}
      >
        <Text
          style={styles.label}
          numberOfLines={1}
        >
          For
        </Text>
        {renderChips(true)}
      </View>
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
        {renderChips(showAll)}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  measure: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    opacity: 0,
  },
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
