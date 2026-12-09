import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSettingsStore } from '../store/settings-store';
import type { BehaviorEntry, BehaviorType } from '../types/behavior';
import { getBehaviorTypeColor } from '../utils/behavior-type-utils';
import { Colors } from '../utils/colors';
import { formatDuration, MS_PER_DAY, MS_PER_MINUTE } from '../utils/time-utils';
import { type DecayUrgency, getDecayUrgency, getEffectiveXp, getTimeUntilNextDecay } from '../utils/xp-utils';
import { StripedProgressBar } from './striped-progress-bar';
import { Text } from './text';

interface Props {
  behavior: BehaviorEntry;
  motionEnabled?: boolean;
  now?: number;
  variant?: 'bar' | 'pill';
  /** Pill: always say "Decay in" before the time. */
  labelled?: boolean;
  /** Pill: XP already lost to decay, shown as a red second half of the same pill. */
  lostXp?: number;
}

/** Decay color reflects whether decay is "good" or "bad" for the behavior type:
 *  desirable goes green, amber, red as decay nears (it hurts progress), undesirable stays
 *  green (decay helps), neutral keeps its type color. */
const DECAY_COLOR: Record<Exclude<BehaviorType, 'desirable'>, string> = {
  undesirable: Colors.cooldown.green,
  neutral: getBehaviorTypeColor('neutral'),
};
const DESIRABLE_DECAY_COLOR: Record<DecayUrgency, string> = {
  calm: Colors.cooldown.green,
  soon: Colors.cooldown.yellow,
  urgent: Colors.cooldown.red,
};
const STRIPE_ANIMATION_MIN_DURATION_MS = 2 * 60 * MS_PER_MINUTE;

export function DecayBar({
  behavior,
  motionEnabled = true,
  now = Date.now(),
  variant = 'bar',
  labelled = false,
  lostXp = 0,
}: Props) {
  const [showLabel, setShowLabel] = useState(false);
  const dayCutoffHour = useSettingsStore(s => s.dayCutoffHour);
  const decay = getTimeUntilNextDecay(behavior, now);
  if (!decay) return null;
  const { daysLeft, everyDays, unit } = decay;
  const isUndesirable = behavior.type === 'undesirable';
  // For desirable/neutral: bar empties as we approach decay (time remaining).
  // For undesirable: decay is a reward, so invert — bar fills as we approach it.
  const ratio = isUndesirable ? 1 - daysLeft / everyDays : daysLeft / everyDays;
  const type = behavior.type ?? 'neutral';
  const color =
    type === 'desirable' ? DESIRABLE_DECAY_COLOR[getDecayUrgency(daysLeft, everyDays, unit)] : DECAY_COLOR[type];
  const timeUntilNextDecayMs = daysLeft * MS_PER_DAY;
  const stripeMotionEnabled = motionEnabled && timeUntilNextDecayMs > STRIPE_ANIMATION_MIN_DURATION_MS;

  if (variant === 'pill') {
    const expanded = labelled || showLabel;
    // XP that the next decay tick takes away, shown only when the pill is expanded.
    const nextLossXp = expanded
      ? Math.round(
          getEffectiveXp(behavior, now, dayCutoffHour) -
            getEffectiveXp(behavior, now + timeUntilNextDecayMs + MS_PER_MINUTE, dayCutoffHour),
        )
      : 0;
    const pill = (
      <Pressable
        style={[styles.pill, lostXp > 0 && styles.pillLeftHalf, { backgroundColor: `${color}24` }]}
        onPress={labelled ? undefined : () => setShowLabel(visible => !visible)}
        accessibilityRole="button"
        accessibilityLabel={`Decays in ${formatDuration(daysLeft * MS_PER_DAY)}`}
      >
        <Ionicons
          name="trending-down"
          size={14}
          color={color}
        />
        <Text
          style={[styles.pillLabel, { color }]}
          numberOfLines={1}
        >
          {expanded ? 'Decays ' : ''}
          {expanded && nextLossXp > 0 ? `${nextLossXp} XP ` : ''}
          {expanded ? 'in ' : ''}
          {formatDuration(daysLeft * MS_PER_DAY)}
        </Text>
      </Pressable>
    );
    if (lostXp <= 0) return pill;
    return (
      <View
        style={styles.merged}
        accessibilityLabel={`${lostXp} XP lost to decay`}
      >
        {pill}
        <View style={styles.lostHalf}>
          <Text
            style={styles.lostLabel}
            numberOfLines={1}
          >
            −{Math.round(lostXp)} XP
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.row}>
      <Ionicons
        name="trending-down"
        size={12}
        color={color}
      />
      <StripedProgressBar
        ratio={ratio}
        color={color}
        direction={isUndesirable ? 1 : -1}
        motionEnabled={stripeMotionEnabled}
      />
      <Text style={[styles.label, { color }]}>{formatDuration(daysLeft * MS_PER_DAY)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: 9,
  },
  pillLeftHalf: {
    borderTopRightRadius: 0,
    borderBottomRightRadius: 0,
  },
  merged: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  lostHalf: {
    justifyContent: 'center',
    paddingHorizontal: 9,
    borderTopRightRadius: 9,
    borderBottomRightRadius: 9,
    backgroundColor: `${Colors.cooldown.red}2E`,
  },
  lostLabel: {
    color: Colors.status.dangerLight,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  pillLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  label: {
    fontSize: 10,
    fontWeight: '600',
    minWidth: 16,
    textAlign: 'right',
  },
});
