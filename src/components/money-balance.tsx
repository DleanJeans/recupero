import { Ionicons } from '@expo/vector-icons';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useBehaviorStore } from '../store/behavior-store';
import { useSettingsStore } from '../store/settings-store';
import { useShopStore } from '../store/shop-store';
import type { RootStackParamList } from '../types/navigation';
import { animateInteger } from '../utils/animation-utils';
import type { SyncIndicator } from '../utils/cloud-sync-status';
import { Colors } from '../utils/colors';
import { formatVnd, getMoneyBalance } from '../utils/money-utils';
import { SYNC_LABELS, SyncIcon } from './sync-indicator';
import { Text } from './text';

interface MoneyBalanceProps {
  disabled?: boolean;
  /**
   * The tab header's sync state: while it isn't hidden, the cloud takes the wallet icon's place, so it shows
   * without taking room from the tab title
   */
  sync?: SyncIndicator;
}

const BALANCE_ANIMATION_MS = 1000;
const BALANCE_ANIMATION_DELAY_MS = 800;
const BALANCE_POP_MS = 500;

export function MoneyBalance({ disabled = false, sync = 'hidden' }: MoneyBalanceProps) {
  const isFocused = useIsFocused();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const behaviors = useBehaviorStore(state => state.behaviors);
  const tasks = useBehaviorStore(state => state.tasks);
  const purchases = useShopStore(state => state.purchases);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const moneyRewardsEnabled = useSettingsStore(state => state.moneyRewardsEnabled);
  const balance = useMemo(
    () => getMoneyBalance(behaviors, purchases, tasks, dayCutoffHour),
    [behaviors, dayCutoffHour, purchases, tasks],
  );
  const [displayedBalance, setDisplayedBalance] = useState(balance);
  const displayedBalanceRef = useRef(balance);
  const previousBalanceRef = useRef(balance);
  const pendingBalanceRef = useRef<number | null>(null);
  const animationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelTweenRef = useRef<(() => void) | null>(null);
  const hasFocusedRef = useRef(false);
  const scale = useSharedValue(1);

  const animateBalance = useCallback(
    (targetBalance: number) => {
      const fromBalance = displayedBalanceRef.current;
      if (animationTimeoutRef.current != null) clearTimeout(animationTimeoutRef.current);
      cancelTweenRef.current?.();
      animationTimeoutRef.current = null;
      scale.value = 1;
      if (fromBalance === targetBalance) return;

      animationTimeoutRef.current = setTimeout(() => {
        animationTimeoutRef.current = null;
        scale.value = withSequence(
          withTiming(1.25, { duration: BALANCE_POP_MS }),
          withTiming(1, { duration: BALANCE_ANIMATION_MS - BALANCE_POP_MS }),
        );
        cancelTweenRef.current = animateInteger({
          from: fromBalance,
          to: targetBalance,
          durationMs: BALANCE_ANIMATION_MS,
          onUpdate: value => {
            displayedBalanceRef.current = value;
            setDisplayedBalance(value);
          },
        });
      }, BALANCE_ANIMATION_DELAY_MS);
    },
    [scale],
  );

  useEffect(() => {
    return () => {
      if (animationTimeoutRef.current != null) clearTimeout(animationTimeoutRef.current);
      cancelTweenRef.current?.();
    };
  }, []);

  useEffect(() => {
    const previousBalance = previousBalanceRef.current;
    previousBalanceRef.current = balance;

    if (!isFocused) {
      if (animationTimeoutRef.current != null) clearTimeout(animationTimeoutRef.current);
      animationTimeoutRef.current = null;
      cancelTweenRef.current?.();
      scale.value = 1;
      if (hasFocusedRef.current && balance !== previousBalance) pendingBalanceRef.current = balance;
      return;
    }

    if (!hasFocusedRef.current) {
      hasFocusedRef.current = true;
      pendingBalanceRef.current = null;
      displayedBalanceRef.current = balance;
      setDisplayedBalance(balance);
      return;
    }

    if (pendingBalanceRef.current != null || balance !== previousBalance) {
      pendingBalanceRef.current = null;
      animateBalance(balance);
    }
  }, [animateBalance, balance, isFocused]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  if (!moneyRewardsEnabled) return null;

  return (
    <Pressable
      style={({ pressed }) => [styles.container, pressed && styles.pressed, disabled && styles.disabled]}
      onPress={() => navigation.navigate('Shop')}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`Money balance ${formatVnd(balance)}${sync !== 'hidden' ? `. ${SYNC_LABELS[sync]}` : ''}`}
    >
      <Animated.View style={[styles.content, animatedStyle]}>
        {sync !== 'hidden' ? (
          <SyncIcon indicator={sync} />
        ) : (
          <Ionicons
            name="wallet-outline"
            size={17}
            color={balance > 0 ? Colors.type.desirable : Colors.text.muted}
          />
        )}
        <Text
          selectable
          style={[styles.value, balance > 0 && styles.valuePositive]}
        >
          {formatVnd(displayedBalance)}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 6,
    paddingVertical: 5,
    borderRadius: 8,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  pressed: {
    opacity: 0.65,
  },
  disabled: {
    opacity: 1,
  },
  value: {
    color: Colors.text.muted,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  valuePositive: {
    color: Colors.type.desirable,
  },
});
