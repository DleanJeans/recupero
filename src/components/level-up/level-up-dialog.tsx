import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import ConfettiCannon from 'react-native-confetti-cannon';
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
  const [clock, setClock] = useState(0);
  const duration = getLevelUpDuration(event.fromXp, event.toXp);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then(enabled => mounted && setReduceMotion(enabled));
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (reduceMotion !== false) return;
    const start = Date.now();
    let frame = 0;
    const tick = () => {
      const t = (Date.now() - start) / 1000;
      setClock(t);
      if (t < duration) frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [duration, reduceMotion]);

  const t = reduceMotion ? duration : clock;
  const frame = getLevelUpFrame(event.fromXp, event.toXp, t);
  const fromLevel = getRankLevel(event.fromXp);
  const color = getRankColor(frame.level);
  const required = xpRequiredForLevel(frame.level);
  const inLevel = frame.level >= MAX_RANK_LEVEL ? required : Math.round(frame.xp - cumulativeXpForLevel(frame.level));
  const gained = Math.round(frame.xp - event.fromXp);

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
            <View style={{ transform: [{ scale: frame.pillScale }] }}>
              <RankPill
                level={frame.level}
                size="lg"
              />
            </View>
            <Text
              style={styles.levelText}
              numberOfLines={1}
            >
              Lv {frame.level}
            </Text>
          </View>
          <View style={styles.track}>
            <RankFill
              level={frame.level}
              style={{ width: `${Math.min(1, Math.max(0, frame.progress)) * 100}%` }}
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
              {frame.level >= MAX_RANK_LEVEL
                ? `${Math.round(frame.xp).toLocaleString()} XP`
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
        {reduceMotion === false && behavior.type === 'desirable' && frame.levelsGained > 0 && (
          <View
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          >
            <ConfettiCannon
              count={120}
              origin={{ x: 0, y: 0 }}
              explosionSpeed={350}
              fallSpeed={2000}
              fadeOut
              autoStart
            />
          </View>
        )}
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
  levelText: { color: Colors.text.secondary, fontSize: 14, fontWeight: '700', flexShrink: 0 },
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
