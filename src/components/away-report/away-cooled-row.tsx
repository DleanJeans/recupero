import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { BehaviorEntry } from '../../types/behavior';
import { type AwayCooledItem, formatAwayShortDuration, getCooledRowFrame } from '../../utils/away-report-utils';
import { Colors } from '../../utils/colors';
import { formatCooldown } from '../../utils/time-utils';
import { BehaviorIcon } from '../behavior-icon';
import { Button } from '../button';
import { CooldownIcon } from '../cooldown-icon';
import { Text } from '../text';

const GREEN = Colors.type.desirable;

interface AwayCooledRowProps {
  item: AwayCooledItem;
  behavior: BehaviorEntry;
  /** Seconds since this row started animating; negative = not started (hidden). */
  t: number;
  popSeconds: number;
  barSeconds: number;
  onPress: () => void;
  onStartTimer: () => void;
}

/** A behavior whose cooldown ended: pops in and its bar charges to full. A rest offers its timer, a limit doesn't. */
export const AwayCooledRow = React.memo(function AwayCooledRow({
  item,
  behavior,
  t,
  popSeconds,
  barSeconds,
  onPress,
  onStartTimer,
}: AwayCooledRowProps) {
  const frame = getCooledRowFrame(t, popSeconds, barSeconds);
  const status = item.limit ? 'Limit over' : `${formatAwayShortDuration(Date.now() - item.endedAt)} ago`;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${behavior.name}, ${item.limit ? 'limit over' : `cooled down ${status}`}`}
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
          <Text
            style={styles.status}
            numberOfLines={1}
          >
            {status}
          </Text>
        </View>
        <View style={styles.line}>
          <CooldownIcon
            size={14}
            color={GREEN}
          />
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${frame.progress * 100}%` }]} />
          </View>
          <Text
            style={styles.length}
            numberOfLines={1}
          >
            {formatCooldown(item.cooldownMinutes)}
          </Text>
        </View>
      </View>
      {!item.limit && (
        <Button
          variant="icon"
          style={styles.play}
          onPress={onStartTimer}
          accessibilityLabel={`Start timer for ${behavior.name}`}
        >
          <Ionicons
            name="play"
            size={18}
            color={GREEN}
          />
        </Button>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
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
  status: { color: GREEN, fontSize: 13, fontWeight: '800', flexShrink: 0 },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: '#333', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3, backgroundColor: GREEN },
  length: {
    color: Colors.text.secondary,
    fontSize: 12,
    fontWeight: '700',
    minWidth: 40,
    textAlign: 'right',
    flexShrink: 0,
  },
  play: {
    width: 40,
    height: 40,
    borderRadius: 20,
    padding: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: `${GREEN}24`,
  },
});
