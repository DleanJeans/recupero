import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Text } from '../../../components/text';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useTimerStore } from '../../../store/timer-store';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { formatStopwatchDuration } from '../../../utils/stopwatch-utils';
import { formatTime } from '../../../utils/time-utils';
import { getBehaviorTimers } from '../../../utils/timer-utils';

/** Timers on the clock for this behavior (running, stopped or paused), shown above its logs. Tap opens the Timer screen. */
export function BehaviorTimerRows({ behaviorId }: { behaviorId: string }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const lockedBehaviorId = useTimerStore(s => s.lockedBehaviorId);
  const startTimestamp = useTimerStore(s => s.startTimestamp);
  const stopTimestamp = useTimerStore(s => s.stopTimestamp);
  const pausedAt = useTimerStore(s => s.pausedAt);
  const subId = useTimerStore(s => s.subId);
  const parked = useTimerStore(s => s.parked);
  const switchTo = useTimerStore(s => s.switchTo);
  const subs = useBehaviorStore(s => s.behaviors.find(b => b.id === behaviorId)?.subBehaviors);
  const timers = useMemo(
    () => getBehaviorTimers({ lockedBehaviorId, startTimestamp, stopTimestamp, pausedAt, subId }, parked, behaviorId),
    [lockedBehaviorId, startTimestamp, stopTimestamp, pausedAt, subId, parked, behaviorId],
  );
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (timers.length === 0) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [timers.length]);

  if (timers.length === 0) return null;
  return (
    <View style={styles.container}>
      {timers.map(timer => {
        const sub = subs?.find(s => s.id === timer.subId);
        const isPaused = timer.startTimestamp == null;
        const isRunning = !isPaused && timer.stopTimestamp == null;
        const label = isPaused ? 'Paused' : isRunning ? '● Now' : 'Not logged';
        const time = isPaused ? formatTime(timer.pausedAt ?? now) : `${formatTime(timer.startTimestamp ?? now)} –`;
        const elapsed = isPaused
          ? ''
          : formatStopwatchDuration(Math.max(0, (timer.stopTimestamp ?? now) - (timer.startTimestamp ?? now)));
        return (
          <Pressable
            key={timer.isCurrent ? 'current' : `parked-${timer.startTimestamp ?? timer.pausedAt}`}
            style={({ pressed }) => [styles.row, isRunning && styles.rowRunning, pressed && styles.pressed]}
            onPress={() => {
              if (!timer.isCurrent) switchTo(behaviorId);
              navigation.navigate('Timer');
            }}
            accessibilityRole="button"
            accessibilityLabel={`Open timer, ${label}, ${elapsed}`}
          >
            {isPaused && (
              <Ionicons
                name="pause"
                size={14}
                color={Colors.text.secondary}
              />
            )}
            <Text
              style={styles.time}
              numberOfLines={1}
            >
              {label} · {time}
            </Text>
            {sub && (
              <View style={styles.sub}>
                {sub.icon ? (
                  <AppIcon
                    value={sub.icon}
                    size={12}
                  />
                ) : null}
                <Text
                  style={styles.subName}
                  numberOfLines={1}
                >
                  {sub.name}
                </Text>
              </View>
            )}
            <Text
              style={[styles.elapsed, isRunning && styles.elapsedRunning]}
              numberOfLines={1}
            >
              {elapsed}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 6, marginHorizontal: 16, marginTop: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.bg.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.bg.card,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  rowRunning: { borderColor: '#2f6f45' },
  pressed: { opacity: 0.75 },
  time: {
    flex: 1,
    color: Colors.text.primary,
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  sub: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  subName: { color: Colors.text.secondary, fontSize: 12, flexShrink: 1 },
  elapsed: {
    flexShrink: 0,
    minWidth: 56,
    textAlign: 'right',
    color: Colors.text.light,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  elapsedRunning: { color: Colors.typeText.desirable },
});
