import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Colors } from '../utils/colors';
import { formatSignedVnd } from '../utils/money-utils';
import { Text } from './text';

export interface MoneyRewardPreview {
  amount: number;
  originalAmount: number;
  multiplier: number;
}

interface LogRewardPreviewProps {
  xp?: number;
  money?: number;
  moneyOriginal?: number;
  moneyMultiplier?: number;
  undesirable?: boolean;
  decayed?: boolean;
  animate?: boolean;
  /** `inline` sits inside a white button: dark text on a tinted chip, final money amount only. */
  variant?: 'default' | 'pill' | 'inline';
}

export const REWARD_ANIMATION_MS = 850;
const REWARD_ANIMATION_DISTANCE = 24;

export function LogRewardPreview({
  xp,
  money,
  moneyOriginal,
  moneyMultiplier,
  undesirable = false,
  decayed = false,
  animate = false,
  variant = 'default',
}: LogRewardPreviewProps) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = animate ? withTiming(1, { duration: REWARD_ANIMATION_MS }) : 0;
  }, [animate, progress]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [{ translateY: -REWARD_ANIMATION_DISTANCE * progress.value }],
  }));

  if (xp == null && money == null) return null;

  const isInline = variant === 'inline';
  const showMoneyMultiplier =
    !isInline && money != null && moneyOriginal != null && moneyMultiplier != null && moneyMultiplier !== 1;
  const penaltyStyle = isInline ? styles.inlinePenalty : styles.penalty;
  const moneyStyle = money != null && money < 0 ? penaltyStyle : isInline ? styles.inlinePositive : styles.money;
  // A red log that earned nothing: its "+0 XP" is red too, at full strength.
  const noXp = decayed && xp != null && Math.round(xp) === 0;
  const xpStyle = undesirable || noXp ? penaltyStyle : isInline ? styles.inlinePositive : styles.xp;
  const wrapReward = (content: React.ReactNode, positive: boolean) => {
    if (variant === 'pill')
      return <View style={[styles.pill, positive ? styles.pillPositive : styles.pillPenalty]}>{content}</View>;
    if (isInline)
      return (
        <View style={[styles.inline, positive ? styles.inlineBgPositive : styles.inlineBgPenalty]}>{content}</View>
      );
    return content;
  };

  return (
    <Animated.View style={[styles.container, isInline && styles.inlineContainer, animate && animatedStyle]}>
      {xp != null &&
        wrapReward(
          <Text
            style={[styles.reward, xpStyle, decayed && !noXp && styles.decayed]}
            numberOfLines={1}
          >
            +{Math.round(xp)} XP
          </Text>,
          !undesirable,
        )}
      {money != null &&
        (showMoneyMultiplier
          ? wrapReward(
              <View style={styles.moneyMultiplierRow}>
                <Text style={[styles.reward, styles.originalMoney, moneyStyle]}>{formatSignedVnd(moneyOriginal)}</Text>
                <Text style={[styles.reward, styles.moneyMultiplier]}>×{moneyMultiplier}</Text>
                <Text style={[styles.reward, moneyStyle]}>{formatSignedVnd(money)}</Text>
              </View>,
              money >= 0,
            )
          : wrapReward(<Text style={[styles.reward, moneyStyle]}>{formatSignedVnd(money)}</Text>, money >= 0))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  reward: {
    flexShrink: 0,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  decayed: {
    opacity: 0.5,
  },
  xp: {
    color: Colors.type.desirable,
  },
  money: {
    color: Colors.type.desirable,
  },
  moneyMultiplierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pill: {
    minHeight: 30,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  pillPositive: {
    backgroundColor: 'rgba(74, 222, 128, 0.14)',
  },
  pillPenalty: {
    backgroundColor: 'rgba(248, 113, 113, 0.14)',
  },
  originalMoney: {
    opacity: 0.65,
    textDecorationLine: 'line-through',
  },
  moneyMultiplier: {
    color: Colors.star.filled,
  },
  penalty: {
    color: Colors.type.undesirable,
  },
  inlineContainer: {
    gap: 6,
  },
  inline: {
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  inlineBgPositive: {
    backgroundColor: Colors.rewardOnLight.positiveBg,
  },
  inlineBgPenalty: {
    backgroundColor: Colors.rewardOnLight.penaltyBg,
  },
  inlinePositive: {
    color: Colors.rewardOnLight.positive,
  },
  inlinePenalty: {
    color: Colors.rewardOnLight.penalty,
  },
});
