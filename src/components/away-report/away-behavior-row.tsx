import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { BehaviorEntry } from '../../types/behavior';
import { type AwayBehaviorItem, getBehaviorRowFrame } from '../../utils/away-report-utils';
import { Colors } from '../../utils/colors';
import { getRank, getRankColor } from '../../utils/rank-utils';
import { getLevel } from '../../utils/xp-utils';
import { BehaviorIcon } from '../behavior-icon';
import { RankFill } from '../rank-fill';
import { RankPill } from '../rank-pill';
import { Text } from '../text';

interface AwayBehaviorRowProps {
  item: AwayBehaviorItem;
  behavior: BehaviorEntry;
  /** Seconds since this row started animating; negative = not started (hidden). */
  t: number;
  popSeconds: number;
  barSeconds: number;
  onPress: () => void;
}

/** A behavior that lost XP: pops in, its bar drains to the new XP and, on a rank drop, the lower rank's pill pops in. */
export const AwayBehaviorRow = React.memo(function AwayBehaviorRow({
  item,
  behavior,
  t,
  popSeconds,
  barSeconds,
  onPress,
}: AwayBehaviorRowProps) {
  const frame = getBehaviorRowFrame(item, t, popSeconds, barSeconds);
  const lost = Math.round(item.from - frame.xp);
  const color = getRankColor(frame.level);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${behavior.name}, lost ${Math.round(item.from - item.to)} XP`}
      style={[styles.row, { opacity: frame.opacity, transform: [{ scale: frame.scale }] }]}
    >
      <View style={styles.icon}>
        <BehaviorIcon
          behavior={behavior}
          size={24}
        />
      </View>
      <View style={styles.body}>
        <View style={styles.line}>
          <Text
            style={styles.name}
            numberOfLines={1}
          >
            {behavior.name}
          </Text>
          {lost > 0 && (
            <Text
              style={styles.lost}
              numberOfLines={1}
            >
              −{lost} XP
            </Text>
          )}
        </View>
        <View style={styles.line}>
          <View style={{ transform: [{ scale: frame.pillScale }] }}>
            <RankPill level={frame.level} />
          </View>
          {frame.dropped && (
            <View style={styles.was}>
              <Ionicons
                name="caret-down"
                size={10}
                color={Colors.type.undesirable}
              />
              <Text
                style={styles.wasText}
                numberOfLines={1}
              >
                {getRank(getLevel(item.from))}
              </Text>
            </View>
          )}
          <View style={styles.track}>
            {frame.ghostEnd > frame.progress && (
              <View
                style={[
                  styles.ghost,
                  {
                    left: `${frame.progress * 100}%`,
                    width: `${(frame.ghostEnd - frame.progress) * 100}%`,
                    backgroundColor: color,
                  },
                ]}
              />
            )}
            <RankFill
              level={frame.level}
              style={{ width: `${frame.progress * 100}%` }}
            />
          </View>
          <Text
            style={styles.xp}
            numberOfLines={1}
          >
            {Math.round(frame.xp).toLocaleString()} XP
          </Text>
        </View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    height: 62,
    marginBottom: 8,
    backgroundColor: Colors.bg.input,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 12,
  },
  icon: { width: 30, alignItems: 'center' },
  body: { flex: 1, minWidth: 0, gap: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  name: { flex: 1, color: Colors.text.primary, fontSize: 15, fontWeight: '700' },
  lost: { color: Colors.type.undesirable, fontSize: 13, fontWeight: '800', flexShrink: 0 },
  was: { flexDirection: 'row', alignItems: 'center', gap: 1, flexShrink: 0 },
  wasText: {
    color: Colors.text.muted,
    fontSize: 11,
    fontWeight: '800',
    textDecorationLine: 'line-through',
  },
  track: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#333',
    overflow: 'hidden',
  },
  ghost: { position: 'absolute', top: 0, bottom: 0, opacity: 0.32, borderRadius: 3 },
  xp: {
    color: Colors.text.secondary,
    fontSize: 12,
    fontWeight: '700',
    minWidth: 52,
    textAlign: 'right',
    flexShrink: 0,
  },
});
