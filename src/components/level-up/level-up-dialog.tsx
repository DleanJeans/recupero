import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BehaviorEntry } from '../../types/behavior';
import { Colors } from '../../utils/colors';
import { getLevelUpDuration, getLevelUpFrame, type LevelUpEvent } from '../../utils/level-up-utils';
import { getRankColor } from '../../utils/rank-utils';
import { cumulativeXpForLevel, getRankLevel, MAX_RANK_LEVEL, xpRequiredForLevel } from '../../utils/xp-utils';
import { AppModal } from '../app-modal';
import { BehaviorIcon } from '../behavior-icon';
import { Button } from '../button';
import { RankFill } from '../rank-fill';
import { RankPill } from '../rank-pill';
import { Text } from '../text';
import { LevelUpConfetti } from './level-up-confetti';

interface LevelUpDialogProps {
  event: LevelUpEvent;
  behavior: BehaviorEntry;
  /** Level-ups still waiting after this one. */
  remaining: number;
  onNext: () => void;
  onOpen: () => void;
}

/** "Level up!": the behavior, its rank going up and its XP bar filling from before the log to now, with confetti. */
export function LevelUpDialog({ event, behavior, remaining, onNext, onOpen }: LevelUpDialogProps) {
  const insets = useSafeAreaInsets();
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);
  const duration = getLevelUpDuration(event.fromXp, event.toXp);
  // The bar width and the pill pop run on the UI thread (shared values); React only re-renders for the text and level.
  const progress = useSharedValue(getLevelUpFrame(event.fromXp, event.toXp, 0).progress);
  const pillScale = useSharedValue(1);
  // The new rank pill starts empty (D -> blank, not D -> D) and pops in once the rank is reached.
  const pillAppear = useSharedValue(0);
  const [view, setView] = useState(() => {
    const first = getLevelUpFrame(event.fromXp, event.toXp, 0);
    return { level: first.level, xp: first.xp, levelsGained: first.levelsGained };
  });

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then(enabled => mounted && setReduceMotion(enabled));
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (reduceMotion === null) return;
    if (reduceMotion) {
      const last = getLevelUpFrame(event.fromXp, event.toXp, duration);
      progress.value = last.progress;
      pillScale.value = 1;
      pillAppear.value = 1;
      setView({ level: last.level, xp: last.xp, levelsGained: last.levelsGained });
      return;
    }
    const start = Date.now();
    let frame = 0;
    let lastLevel = -1;
    let lastText = -1;
    const tick = () => {
      const t = Math.min(duration, (Date.now() - start) / 1000);
      const f = getLevelUpFrame(event.fromXp, event.toXp, t);
      progress.value = f.progress;
      // The first rank reached pops in via pillAppear (0 -> past the size -> size); only later ranks use the bump.
      pillScale.value = f.levelsGained > 1 ? f.pillScale : 1;
      // Text only needs ~12 updates a second; a level change or the last frame updates at once.
      if (f.level !== lastLevel || t - lastText >= 0.08 || t >= duration) {
        lastLevel = f.level;
        lastText = t;
        setView({ level: f.level, xp: f.xp, levelsGained: f.levelsGained });
      }
      if (t < duration) frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [duration, reduceMotion, event.fromXp, event.toXp, progress, pillScale, pillAppear]);

  const rankReached = view.levelsGained > 0;
  useEffect(() => {
    if (rankReached && reduceMotion === false)
      pillAppear.value = withSequence(withTiming(1.25, { duration: 180 }), withTiming(1, { duration: 120 }));
  }, [rankReached, reduceMotion, pillAppear]);

  const barStyle = useAnimatedStyle(() => ({ width: `${Math.min(1, Math.max(0, progress.value)) * 100}%` }));
  const pillStyle = useAnimatedStyle(() => ({ transform: [{ scale: pillScale.value * pillAppear.value }] }));

  const fromLevel = getRankLevel(event.fromXp);
  const color = getRankColor(view.level);
  const required = xpRequiredForLevel(view.level);
  const inLevel = view.level >= MAX_RANK_LEVEL ? required : Math.round(view.xp - cumulativeXpForLevel(view.level));
  const gained = Math.round(view.xp - event.fromXp);

  return (
    <AppModal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onNext}
    >
      <View style={[styles.overlay, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.dialog}>
          <Text
            style={[styles.kicker, { color }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
          >
            {event.whileAway ? 'RANK UP WHILE YOU WERE AWAY' : 'RANK UP!'}
          </Text>
          <View style={[styles.iconRing, { backgroundColor: `${color}24`, borderColor: `${color}66` }]}>
            <BehaviorIcon
              behavior={behavior}
              size={44}
            />
          </View>
          <Text
            style={styles.name}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {behavior.name}
          </Text>
          <View style={styles.ranks}>
            <RankPill
              level={fromLevel}
              size="md"
              style={{ alignSelf: 'center' }}
            />
            <Ionicons
              name="arrow-forward"
              size={16}
              color={Colors.text.muted}
            />
            {/* Scaled to 0 (keeps its space empty) until the new rank is reached, then pops in. */}
            <Animated.View style={pillStyle}>
              <RankPill
                level={view.level}
                size="lg"
              />
            </Animated.View>
          </View>
          <View style={styles.track}>
            <RankFill
              level={view.level}
              style={barStyle}
            />
          </View>
          <View style={styles.xpRow}>
            <Text
              style={styles.gained}
              numberOfLines={1}
            >
              +{gained.toLocaleString()} XP
            </Text>
            <Text
              style={styles.xp}
              numberOfLines={1}
            >
              {view.level >= MAX_RANK_LEVEL
                ? `${Math.round(view.xp).toLocaleString()} XP`
                : `${inLevel.toLocaleString()}/${required.toLocaleString()} XP`}
            </Text>
          </View>
          <View style={styles.buttons}>
            <Button
              variant="secondary"
              style={styles.button}
              onPress={onOpen}
            >
              Open
            </Button>
            <Button
              variant="primary"
              style={styles.button}
              onPress={onNext}
            >
              {remaining > 0 ? `Next (${remaining})` : 'Nice!'}
            </Button>
          </View>
        </View>
        {reduceMotion === false && behavior.type === 'desirable' && view.levelsGained > 0 && <LevelUpConfetti />}
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', paddingHorizontal: 24, backgroundColor: 'rgba(0,0,0,0.62)' },
  dialog: {
    backgroundColor: '#1a1a1a',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#2e2e2e',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    alignItems: 'center',
  },
  kicker: { fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  iconRing: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  name: {
    alignSelf: 'stretch',
    textAlign: 'center',
    color: Colors.text.primary,
    fontSize: 21,
    fontWeight: '800',
    marginTop: 10,
  },
  ranks: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, height: 34 },
  track: {
    alignSelf: 'stretch',
    height: 10,
    borderRadius: 5,
    backgroundColor: '#333',
    overflow: 'hidden',
    marginTop: 16,
  },
  xpRow: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, gap: 12 },
  gained: { color: Colors.type.desirable, fontSize: 13, fontWeight: '800', flexShrink: 0 },
  xp: { color: Colors.text.secondary, fontSize: 13, fontWeight: '700', flexShrink: 0, textAlign: 'right' },
  buttons: { alignSelf: 'stretch', flexDirection: 'row', gap: 10, marginTop: 18 },
  button: { flex: 1 },
});
