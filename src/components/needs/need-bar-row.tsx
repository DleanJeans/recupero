import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import type { NeedConfig, NeedId } from '../../types/need';
import { Colors } from '../../utils/colors';
import { getNeedLevelTone, NEED_INFO, type NeedLevelTone } from '../../utils/need-utils';
import { Text } from '../text';
import { FitbitWarningBadge } from './fitbit-warning-badge';

export const NEED_TONE_COLORS: Record<NeedLevelTone, string> = {
  good: Colors.type.desirable,
  low: Colors.type.neutral,
  craving: Colors.type.undesirable,
};

const ANIMATION_MS = 900;
/** Level each bar last showed, kept across remounts so returning to Cues animates from it. */
const lastShownLevels = new Map<NeedId, number>();

interface NeedBarRowProps {
  needId: NeedId;
  config: NeedConfig;
  level?: number;
  detail: string;
  /** Behaviors whose running timers are filling this need; shown with a timer icon before `detail`. */
  timerNames?: string[];
  /** The place someone you know lives at, while being there fills this need; shown like a timer, with a home icon. */
  stayPlaceName?: string;
  /** Greyed out, with a pause sign instead of the level: it doesn't fall, nudge or hurt right now. */
  paused?: boolean;
  onPress: () => void;
}

/** One Sims-style need: name, level bar with a tick at the craving line, and when it next craves. */
export function NeedBarRow({
  needId,
  config,
  level,
  detail,
  timerNames,
  stayPlaceName,
  paused,
  onPress,
}: NeedBarRowProps) {
  const info = NEED_INFO[needId];
  const fillingNames = [...(timerNames ?? []), ...(stayPlaceName ? [stayPlaceName] : [])];
  const tone = level == null || paused ? undefined : getNeedLevelTone(level, config.cravingLine);
  const color = tone ? NEED_TONE_COLORS[tone] : Colors.text.faint;
  const isFocused = useIsFocused();
  const startLevel = lastShownLevels.get(needId) ?? level ?? 0;
  const anim = useRef(new Animated.Value(startLevel)).current;
  const [shownPct, setShownPct] = useState(Math.round(startLevel));
  const wasFocused = useRef(false);

  useEffect(() => {
    const id = anim.addListener(({ value }) => setShownPct(Math.round(value)));
    return () => anim.removeListener(id);
  }, [anim]);

  // Changes animate only when the screen is entered or returned to (e.g. after logging from
  // Routines or from the need sheet's Log button); while it stays open, bars just follow the level.
  useEffect(() => {
    const justFocused = isFocused && !wasFocused.current;
    wasFocused.current = isFocused;
    if (!isFocused || level == null) return;
    const from = lastShownLevels.get(needId);
    lastShownLevels.set(needId, level);
    anim.stopAnimation();
    if (justFocused && from != null && Math.abs(from - level) >= 1) {
      anim.setValue(from);
      Animated.timing(anim, {
        toValue: level,
        duration: ANIMATION_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
    } else {
      anim.setValue(level);
    }
  }, [anim, isFocused, level, needId]);

  const width = anim.interpolate({ inputRange: [0, 2, 100], outputRange: ['2%', '2%', '100%'], extrapolate: 'clamp' });

  return (
    <Pressable
      style={({ pressed }) => [styles.row, paused && styles.paused, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${info.label} ${level == null ? 'unknown' : `${Math.round(level)}%`}${paused ? ', paused' : ''}`}
    >
      <View style={styles.main}>
        <View style={styles.emojiWrap}>
          <Text style={styles.emoji}>{info.emoji}</Text>
          <FitbitWarningBadge needId={needId} />
        </View>
        <Text
          style={styles.label}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {info.label}
        </Text>
        <View style={styles.track}>
          {level != null && <Animated.View style={[styles.fill, { width, backgroundColor: color }]} />}
          <View style={[styles.tick, { left: `${config.cravingLine}%` }]} />
        </View>
        {paused ? (
          <View style={styles.pauseSign}>
            <Ionicons
              name="pause"
              size={14}
              color={Colors.text.light}
            />
          </View>
        ) : (
          <Text
            numberOfLines={1}
            style={[styles.pct, { color }]}
          >
            {level == null ? '–' : `${shownPct}%`}
          </Text>
        )}
      </View>
      {fillingNames.length > 0 ? (
        <View style={styles.timerDetail}>
          <Ionicons
            name={timerNames?.length ? 'stopwatch-outline' : 'home-outline'}
            size={12}
            color={Colors.typeText.desirable}
          />
          <Text
            style={[styles.detail, styles.timerText]}
            numberOfLines={1}
          >
            {fillingNames.join(', ')} · {detail}
          </Text>
        </View>
      ) : (
        <Text style={[styles.detail, tone === 'craving' && { color }]}>{detail}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingVertical: 6,
    gap: 2,
  },
  pressed: {
    opacity: 0.7,
  },
  paused: {
    opacity: 0.55,
  },
  main: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  emojiWrap: { width: 22 },
  emoji: {
    fontSize: 16,
    width: 22,
    textAlign: 'center',
  },
  label: {
    color: Colors.text.primary,
    fontSize: 14,
    fontWeight: '600',
    width: 92,
  },
  track: {
    flex: 1,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.bg.input,
    overflow: 'hidden',
  },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 5,
  },
  tick: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  pct: {
    minWidth: 40,
    flexShrink: 0,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '700',
  },
  pauseSign: { minWidth: 40, flexShrink: 0, alignItems: 'flex-end' },
  timerDetail: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: 30 },
  timerText: { flexShrink: 1, marginLeft: 0, color: Colors.typeText.desirable },
  detail: {
    color: Colors.text.faint,
    fontSize: 11,
    marginLeft: 30,
  },
});
