import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { ProgressRing } from '../../../components/progress-ring';
import { Text } from '../../../components/text';
import type { ProjectNode } from '../../../types/project';
import { Colors } from '../../../utils/colors';
import type { NodeProgress, NodeState } from '../../../utils/project-utils';

export const LABEL_WIDTH = 120;
const COMPACT_LABEL_WIDTH = 92;
const LABEL_HEIGHT = 40;

/** Box a node takes up, and where its circle's center sits in it, so a parent can place it by that center.
 *  The box must hold the whole node: Android ignores touches outside a view's bounds. */
export function getNodeBox(size: number, compact = false) {
  const width = compact ? COMPACT_LABEL_WIDTH : LABEL_WIDTH;
  return { width, height: size + LABEL_HEIGHT, centerX: width / 2, centerY: size / 2 };
}

interface TreeNodeViewProps {
  node: ProjectNode;
  state: NodeState;
  progress: NodeProgress;
  color: string;
  size: number;
  selected?: boolean;
  /** Smaller label text, for the canvas. */
  compact?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
}

/** One skill-tree node: a circle (filled when unlocked, a progress ring when open, dashed when locked)
 *  with its title and status under it. Fills the box from getNodeBox. */
export function TreeNodeView({
  node,
  state,
  progress,
  color,
  size,
  selected,
  compact,
  onPress,
  onLongPress,
}: TreeNodeViewProps) {
  const emojiSize = Math.round(size * 0.42);
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={styles.wrap}
      accessibilityRole="button"
      accessibilityLabel={`${node.title}, ${state === 'unlocked' ? 'unlocked' : state === 'open' ? progress.short : 'locked'}`}
      hitSlop={4}
    >
      <View style={[selected && styles.selected, selected && { borderRadius: size / 2 + 4 }]}>
        {state === 'open' ? (
          <ProgressRing
            share={progress.progress}
            size={size}
            thickness={4}
            color={color}
            trackColor={Colors.border.default}
          >
            <View style={[styles.inner, { width: size - 8, height: size - 8, borderRadius: size / 2 }]}>
              <AppIcon
                value={node.emoji}
                fallback="⭐"
                size={emojiSize}
              />
            </View>
          </ProgressRing>
        ) : (
          <View
            style={[
              styles.circle,
              { width: size, height: size, borderRadius: size / 2 },
              state === 'unlocked'
                ? { backgroundColor: `${color}33`, borderColor: color, borderWidth: 3 }
                : styles.locked,
            ]}
          >
            <AppIcon
              value={node.emoji}
              fallback="⭐"
              size={emojiSize}
              style={state === 'locked' ? styles.lockedEmoji : undefined}
            />
          </View>
        )}
        {state !== 'open' && (
          <View style={[styles.badge, state === 'unlocked' ? { backgroundColor: color } : styles.badgeLocked]}>
            <Ionicons
              name={state === 'unlocked' ? 'checkmark' : 'lock-closed'}
              size={11}
              color={state === 'unlocked' ? Colors.bg.black : Colors.text.light}
            />
          </View>
        )}
      </View>
      <View style={styles.label}>
        <Text
          style={[styles.title, compact && styles.titleCompact, state === 'locked' && styles.titleLocked]}
          numberOfLines={1}
        >
          {node.title}
        </Text>
        <Text
          style={[
            styles.status,
            compact && styles.statusCompact,
            state === 'unlocked' && { color },
            progress.missing && styles.missing,
          ]}
          numberOfLines={1}
        >
          {progress.short}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center' },
  selected: { borderWidth: 3, borderColor: Colors.cooldown.yellow, padding: 1, margin: -4 },
  inner: { backgroundColor: Colors.bg.card, alignItems: 'center', justifyContent: 'center' },
  circle: { alignItems: 'center', justifyContent: 'center' },
  locked: { backgroundColor: Colors.bg.darker, borderColor: Colors.border.dim, borderWidth: 2, borderStyle: 'dashed' },
  lockedEmoji: { opacity: 0.35 },
  badge: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeLocked: { backgroundColor: Colors.bg.elevated },
  label: {
    marginTop: 5,
    alignSelf: 'stretch',
    alignItems: 'center',
    backgroundColor: Colors.bg.primary,
    borderRadius: 6,
    paddingHorizontal: 2,
  },
  title: { color: Colors.text.primary, fontSize: 13, fontWeight: '700' },
  titleCompact: { fontSize: 11.5 },
  titleLocked: { color: Colors.text.muted },
  status: { color: Colors.text.muted, fontSize: 11 },
  statusCompact: { fontSize: 10 },
  missing: { color: Colors.type.undesirable },
});
