import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useBehaviorStore } from '../store/behavior-store';
import { useRestTimerStore } from '../store/rest-timer-store';
import { useSettingsStore } from '../store/settings-store';
import { Colors } from '../utils/colors';
import {
  formatRestClock,
  getNextSetNumber,
  getRestPhase,
  REST_STEP_SECONDS,
  type RestPhase,
} from '../utils/rest-timer-utils';
import { Button } from './button';
import { ProgressRing } from './progress-ring';
import { Text } from './text';

const PALETTE: Record<
  Exclude<RestPhase, 'done'>,
  { bg: string; border: string; text: string; sub: string; btn: string }
> = {
  rest: { bg: '#1a2430', border: '#2c4a68', text: '#8cc8ff', sub: '#9fb6cc', btn: '#243447' },
  go: { bg: '#163020', border: '#2f8a4a', text: Colors.type.desirable, sub: '#a5d6a7', btn: '#1f4a2c' },
  over: { bg: '#2e2614', border: '#7a5a1a', text: Colors.type.neutral, sub: '#d8c08a', btn: '#463a1c' },
};

interface RestTimerPillProps {
  /** Log the resting behaviour again. */
  onPress: (behaviorId: string) => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * The rest between sets, docked at the bottom next to the timer pills: a ring and the time left, −15 / +15
 * and Skip. Turns green with "Go" at 0, then counts up in amber until the next set or 10 minutes. Tapping the
 * ring or the name opens that behaviour's log form.
 */
export function RestTimerPill({ onPress, style }: RestTimerPillProps) {
  const session = useRestTimerStore(s => s.session);
  const behavior = useBehaviorStore(s => s.behaviors.find(b => b.id === session?.behaviorId));
  const dayCutoffHour = useSettingsStore(s => s.dayCutoffHour);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!session) return;
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(interval);
  }, [session]);

  const phase = getRestPhase(session, now);
  useEffect(() => {
    if (session && phase === 'done') useRestTimerStore.getState().clear();
  }, [session, phase]);

  if (!session || phase === 'done') return null;

  const colors = PALETTE[phase];
  const leftSec = (session.endsAt - now) / 1000;
  const share = phase === 'rest' ? Math.max(0, leftSec / session.totalSec) : 1;
  const nextSet = behavior ? getNextSetNumber(behavior.logs, now, dayCutoffHour) : undefined;
  const name = behavior?.name ?? 'Rest';
  const setText = nextSet ? ` · set ${nextSet}` : '';
  const label = phase === 'over' ? `Over · ${name}` : `${name}${setText}`;
  const time = phase === 'go' ? 'Go' : phase === 'over' ? `+${formatRestClock(leftSec)}` : formatRestClock(leftSec);
  const { adjust, clear } = useRestTimerStore.getState();

  return (
    <Animated.View
      style={[styles.wrap, style]}
      // Fade only: a slide's 25 px start offset could stick on Android and leave the pill under the buttons below it
      entering={FadeIn.duration(220)}
      exiting={FadeOut.duration(180)}
      pointerEvents="box-none"
    >
      <View
        style={[styles.pill, { backgroundColor: colors.bg, borderColor: colors.border }]}
        accessibilityLabel={`Rest timer for ${name}, ${time}`}
      >
        <Pressable
          style={({ pressed }) => [styles.body, pressed && styles.pressed]}
          onPress={() => onPress(session.behaviorId)}
          disabled={!behavior}
          accessibilityRole="button"
          accessibilityLabel={`Log ${name} again`}
        >
          <ProgressRing
            share={share}
            size={44}
            thickness={4}
            color={colors.text}
            trackColor={colors.btn}
          >
            <Ionicons
              name="timer-outline"
              size={18}
              color={colors.text}
            />
          </ProgressRing>
          <View style={styles.texts}>
            <Text
              style={[styles.label, { color: colors.sub }]}
              numberOfLines={1}
            >
              {label}
            </Text>
            <Text
              style={[styles.time, { color: phase === 'rest' ? Colors.text.primary : colors.text }]}
              numberOfLines={1}
            >
              {time}
            </Text>
          </View>
        </Pressable>
        {phase === 'rest' && (
          <Pressable
            style={({ pressed }) => [styles.step, { backgroundColor: colors.btn }, pressed && styles.pressed]}
            onPress={() => adjust(-REST_STEP_SECONDS, Date.now())}
            accessibilityRole="button"
            accessibilityLabel={`${REST_STEP_SECONDS} seconds less rest`}
          >
            <Text
              style={styles.stepText}
              numberOfLines={1}
            >
              −{REST_STEP_SECONDS}
            </Text>
          </Pressable>
        )}
        <Pressable
          style={({ pressed }) => [styles.step, { backgroundColor: colors.btn }, pressed && styles.pressed]}
          onPress={() => adjust(REST_STEP_SECONDS, Date.now())}
          accessibilityRole="button"
          accessibilityLabel={`${REST_STEP_SECONDS} seconds more rest`}
        >
          <Text
            style={styles.stepText}
            numberOfLines={1}
          >
            +{REST_STEP_SECONDS}
          </Text>
        </Pressable>
        <Button
          variant="icon"
          style={[styles.step, { backgroundColor: colors.btn }]}
          onPress={clear}
          accessibilityLabel={phase === 'rest' ? 'Skip rest' : 'Close rest timer'}
        >
          <Ionicons
            name={phase === 'rest' ? 'play-skip-forward' : 'close'}
            size={17}
            color={Colors.text.lightest}
          />
        </Button>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  pill: {
    width: '94%',
    maxWidth: 480,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 8,
    paddingLeft: 8,
    paddingRight: 8,
  },
  body: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  texts: { flex: 1, minWidth: 0 },
  label: { fontSize: 12, fontWeight: '500' },
  time: { fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'], flexShrink: 0 },
  step: {
    height: 38,
    minWidth: 44,
    paddingHorizontal: 8,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  stepText: { color: Colors.text.lightest, fontWeight: '700', fontSize: 13, fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.75 },
});
