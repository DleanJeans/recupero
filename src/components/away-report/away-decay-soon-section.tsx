import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Colors } from '../../utils/colors';
import type { DecaySoonItem } from '../../utils/decay-soon-utils';
import { getRank } from '../../utils/rank-utils';
import { formatDuration } from '../../utils/time-utils';
import { BehaviorIcon } from '../behavior-icon';
import { RankFill } from '../rank-fill';
import { RankPill } from '../rank-pill';
import { Text } from '../text';

const URGENCY_COLOR = { soon: Colors.cooldown.yellow, urgent: Colors.cooldown.red } as const;

interface AwayDecaySoonSectionProps {
  items: DecaySoonItem[];
  /** Seconds before the rows pop in, so they come after the decayed ones. */
  delaySeconds: number;
  popSeconds: number;
  onOpenBehavior: (behaviorId: string) => void;
  /** Where each row sits inside the section, for the "x more" hint. */
  onRowLayout: (behaviorId: string, y: number, height: number) => void;
}

/** "Decaying soon": behaviors whose next decay is close, with the XP it takes and the time left. */
export function AwayDecaySoonSection({
  items,
  delaySeconds,
  popSeconds,
  onOpenBehavior,
  onRowLayout,
}: AwayDecaySoonSectionProps) {
  if (items.length === 0) return null;
  return (
    <>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>DECAYING SOON</Text>
        <Text style={styles.sectionDetail}>soonest first</Text>
      </View>
      {items.map((item, index) => (
        <View
          key={item.behavior.id}
          onLayout={event => onRowLayout(item.behavior.id, event.nativeEvent.layout.y, event.nativeEvent.layout.height)}
        >
          <DecaySoonRow
            item={item}
            delaySeconds={delaySeconds + index * Math.min(0.1, popSeconds)}
            popSeconds={popSeconds}
            onPress={() => onOpenBehavior(item.behavior.id)}
          />
        </View>
      ))}
    </>
  );
}

function DecaySoonRow({
  item,
  delaySeconds,
  popSeconds,
  onPress,
}: {
  item: DecaySoonItem;
  delaySeconds: number;
  popSeconds: number;
  onPress: () => void;
}) {
  const pop = useRef(new Animated.Value(popSeconds > 0 ? 0 : 1)).current;
  useEffect(() => {
    if (popSeconds <= 0) return;
    const animation = Animated.timing(pop, {
      toValue: 1,
      duration: popSeconds * 1000,
      delay: delaySeconds * 1000,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [delaySeconds, pop, popSeconds]);

  const { behavior, urgency, level, afterLevel, progress, riskStart } = item;
  const color = URGENCY_COLOR[urgency];
  const loss = Math.round(item.xp - item.after);
  const time = formatDuration(item.msLeft);
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] });

  return (
    <Animated.View style={{ opacity: pop, transform: [{ scale }] }}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${behavior.name}, loses ${loss} XP in ${time}`}
        style={styles.row}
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
            <View style={[styles.soon, { backgroundColor: `${color}26` }]}>
              <Ionicons
                name="trending-down"
                size={13}
                color={color}
              />
              <Text
                style={[styles.soonText, { color }]}
                numberOfLines={1}
              >
                −{loss} XP in {time}
              </Text>
            </View>
          </View>
          <View style={styles.line}>
            <RankPill level={level} />
            {afterLevel < level && (
              <Text
                style={styles.drop}
                numberOfLines={1}
              >
                → {getRank(afterLevel)}
              </Text>
            )}
            <View style={styles.track}>
              <RankFill
                level={level}
                style={{ width: `${progress * 100}%` }}
              />
              {progress > riskStart && (
                <View
                  style={[
                    styles.risk,
                    { left: `${riskStart * 100}%`, width: `${(progress - riskStart) * 100}%`, backgroundColor: color },
                  ]}
                />
              )}
            </View>
            <Text
              style={styles.xp}
              numberOfLines={1}
            >
              {Math.round(item.xp).toLocaleString()} XP
            </Text>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  section: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: 4,
    paddingTop: 12,
    paddingBottom: 8,
  },
  sectionTitle: { color: Colors.text.faint, fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  sectionDetail: { color: Colors.text.faint, fontSize: 12 },
  row: {
    height: 62,
    marginBottom: 8,
    backgroundColor: Colors.bg.card,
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
  soon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
    flexShrink: 0,
  },
  soonText: { fontSize: 12, fontWeight: '800' },
  drop: { color: Colors.type.undesirable, fontSize: 11, fontWeight: '800', flexShrink: 0 },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: '#333', overflow: 'hidden' },
  risk: { position: 'absolute', top: 0, bottom: 0, opacity: 0.75 },
  xp: {
    color: Colors.text.secondary,
    fontSize: 12,
    fontWeight: '700',
    minWidth: 52,
    textAlign: 'right',
    flexShrink: 0,
  },
});
