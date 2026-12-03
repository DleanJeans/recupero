import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useBehaviorStore } from '../store/behavior-store';
import type { BehaviorEntry } from '../types/behavior';
import { getGroupKey, normalizeGroupName } from '../utils/behavior-group-utils';
import { Colors } from '../utils/colors';
import { AppIcon } from './app-icon';
import { Text } from './text';

const DEFAULT_GROUP_EMOJI = '📁';

/** Small pill above a Routines card's name: the group's icon and name. Nothing for ungrouped behaviours, or for a
 *  collapsed group card whose title already is the group name. */
export function BehaviorGroupPill({ behavior }: { behavior: BehaviorEntry }) {
  const key = getGroupKey(behavior.group);
  const emoji = useBehaviorStore(s => (key ? s.groupEmojis?.[key] : undefined));
  const group = normalizeGroupName(behavior.group);
  if (!key || !group || getGroupKey(behavior.name) === key) return null;
  return (
    <View style={styles.row}>
      <View style={styles.pill}>
        <AppIcon
          value={emoji}
          fallback={DEFAULT_GROUP_EMOJI}
          size={11}
          style={styles.emoji}
        />
        <Text
          style={styles.label}
          numberOfLines={1}
        >
          {group}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', marginBottom: 3 },
  pill: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: Colors.bg.input,
  },
  emoji: { flexShrink: 0, fontSize: 11 },
  label: { flexShrink: 1, color: Colors.text.light, fontSize: 11, fontWeight: '600' },
});
