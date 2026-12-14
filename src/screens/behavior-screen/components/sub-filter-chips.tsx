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
  /** A vertical list (side panel on wide windows), each row with its rank on the right. */
  vertical?: boolean;
}

/**
 * All / one chip per sub-behavior above the log list. The chips show their full name; the row scrolls sideways.
 */
export function SubFilterChips({ behavior, value, onChange, vertical }: Props) {
  const dayCutoffHour = useSettingsStore(s => s.dayCutoffHour);
  const subs = getSubBehaviors(behavior);
  if (subs.length === 0) return null;
  const now = Date.now();
  const levelOf = (view: BehaviorEntry) =>
    view.xpEnabled ? getLevel(getEffectiveXp(view, now, dayCutoffHour)) : undefined;
  const allLevel = levelOf(behavior);

  const chipStyle = (on: boolean) =>
    vertical ? [styles.listRow, on && styles.listRowOn] : [styles.chip, on && styles.chipOn];
  const labelStyle = (on: boolean) =>
    vertical ? [styles.label, styles.listLabel, on && styles.listLabelOn] : [styles.label, on && styles.labelOn];
  const chips = (
    <>
      <Pressable
        style={chipStyle(value == null)}
        onPress={() => onChange(undefined)}
        accessibilityRole="button"
        accessibilityState={{ selected: value == null }}
      >
        <Text style={labelStyle(value == null)}>All</Text>
        {allLevel != null && (
          <RankPill
            level={allLevel}
            motionEnabled={false}
            style={styles.pill}
          />
        )}
      </Pressable>
      {subs.map(sub => {
        const selected = sub.id === value;
        const level = levelOf(getSubView(behavior, sub.id));
        return (
          <Pressable
            key={sub.id}
            style={chipStyle(selected)}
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
            <Text
              style={labelStyle(selected)}
              numberOfLines={1}
            >
              {sub.name}
            </Text>
            {level != null && (
              <RankPill
                level={level}
                motionEnabled={false}
                style={styles.pill}
              />
            )}
          </Pressable>
        );
      })}
    </>
  );
  if (vertical) return <View style={styles.list}>{chips}</View>;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      style={styles.scroll}
    >
      {chips}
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
  list: {
    marginHorizontal: 16,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: Colors.bg.card,
    overflow: 'hidden',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 40,
    paddingHorizontal: 14,
  },
  listRowOn: {
    backgroundColor: Colors.bg.elevated,
  },
  listLabel: {
    flex: 1,
    fontSize: 14,
    color: Colors.text.muted,
  },
  listLabelOn: {
    color: Colors.text.primary,
  },
  pill: {
    alignSelf: 'center',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
