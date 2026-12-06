import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { RankPill } from '../../../components/rank-pill';
import { Text } from '../../../components/text';
import { useSettingsStore } from '../../../store/settings-store';
import type { BehaviorEntry } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { getSubBehaviors, getSubColor, getSubView } from '../../../utils/sub-behavior-utils';
import { getEffectiveXp, getLevel } from '../../../utils/xp-utils';

interface Props {
  behavior: BehaviorEntry;
  /** Undefined = All. */
  value: string | undefined;
  onChange: (subId: string | undefined) => void;
}

/**
 * All / one chip per sub-behavior above the log list. The picked chip shows its name; the others show only their
 * icon and rank so every chip fits on one line.
 */
export function SubFilterChips({ behavior, value, onChange }: Props) {
  const dayCutoffHour = useSettingsStore(s => s.dayCutoffHour);
  const subs = getSubBehaviors(behavior);
  if (subs.length === 0) return null;
  const now = Date.now();
  const levelOf = (view: BehaviorEntry) =>
    view.xpEnabled ? getLevel(getEffectiveXp(view, now, dayCutoffHour)) : undefined;
  const allLevel = levelOf(behavior);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      style={styles.scroll}
    >
      <Pressable
        style={[styles.chip, value == null && styles.chipOn]}
        onPress={() => onChange(undefined)}
        accessibilityRole="button"
        accessibilityState={{ selected: value == null }}
      >
        <Text style={[styles.label, value == null && styles.labelOn]}>All</Text>
        {allLevel != null && (
          <RankPill
            level={allLevel}
            motionEnabled={false}
          />
        )}
      </Pressable>
      {subs.map(sub => {
        const selected = sub.id === value;
        const level = levelOf(getSubView(behavior, sub.id));
        return (
          <Pressable
            key={sub.id}
            style={[styles.chip, selected && styles.chipOn]}
            onPress={() => onChange(sub.id)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={sub.name}
          >
            {sub.icon ? (
              <AppIcon
                value={sub.icon}
                size={15}
              />
            ) : (
              <View style={[styles.dot, { backgroundColor: getSubColor(behavior, sub.id) }]} />
            )}
            {selected && (
              <Text
                style={[styles.label, styles.labelOn]}
                numberOfLines={1}
              >
                {sub.name}
              </Text>
            )}
            {level != null && (
              <RankPill
                level={level}
                motionEnabled={false}
              />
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
    gap: 6,
    paddingHorizontal: 16,
    paddingBottom: 6,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: Colors.border.default,
    backgroundColor: Colors.bg.card,
    paddingHorizontal: 11,
  },
  chipOn: {
    backgroundColor: '#fff',
    borderColor: '#fff',
  },
  label: {
    color: Colors.text.light,
    fontSize: 13,
    fontWeight: '700',
  },
  labelOn: {
    color: '#000',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
