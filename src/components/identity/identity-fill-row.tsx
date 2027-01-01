import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useReduceMotion } from '../../hooks/use-reduce-motion';
import { useBehaviorStore } from '../../store/behavior-store';
import type { Identity } from '../../types/identity';
import { Colors } from '../../utils/colors';
import { getIdentityTrackTones } from '../../utils/identity-color-utils';
import { getFillFrames, IDENTITY_FILL_MS, IDENTITY_FLY_MS, type IdentityFill } from '../../utils/identity-fill-utils';
import { getVoteBar, splitIdentityText } from '../../utils/identity-utils';
import { AppIcon } from '../app-icon';
import { IconTile } from '../icon-tile';
import { RankPill } from '../rank-pill';
import { Text } from '../text';

const ICON_SIZE = 50;
const FLYER_SIZE = 40;
const POP_MS = 420;

interface Props {
  identity: Identity;
  fill: IdentityFill;
  /** Delay before the behaviour's icon takes off, so the card has slid in first. */
  delayMs: number;
  /** Called when the bar is full and the new rank pops in. */
  onRankUp: () => void;
}

/** One identity on the card after a log: the behaviour's icon flies into the bar, which fills up. */
export function IdentityFillRow({ identity, fill, delayMs, onRankUp }: Props) {
  const reduceMotion = useReduceMotion();
  const window = useWindowDimensions();
  const behaviorIcon = useBehaviorStore(
    state => state.behaviors.find(behavior => behavior.id === fill.behaviorId)?.icon,
  );
  const { start, end, ranksUp, level } = getFillFrames(fill);
  const gained = fill.to - fill.from;
  const [stage, setStage] = useState<'before' | 'landed' | 'rank'>('before');
  const [trackWidth, setTrackWidth] = useState(0);
  const fly = useRef(new Animated.Value(0)).current;
  const grow = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const rankPop = useRef(new Animated.Value(0)).current;
  const rankUp = useRef(onRankUp);
  rankUp.current = onRankUp;

  // biome-ignore lint/correctness/useExhaustiveDependencies: plays once for the fill it was made with
  useEffect(() => {
    if (gained === 0) return;
    const timing = (value: Animated.Value, duration: number, easing = Easing.out(Easing.cubic), native = true) =>
      Animated.timing(value, { toValue: 1, duration, easing, useNativeDriver: native });
    let stopped = false;
    const arrive = () => {
      if (stopped) return;
      setStage('landed');
      timing(pop, reduceMotion ? 1 : POP_MS, Easing.out(Easing.back(2.5))).start();
      timing(grow, reduceMotion ? 1 : IDENTITY_FILL_MS, undefined, false).start(({ finished }) => {
        if (!finished || stopped || !ranksUp) return;
        setStage('rank');
        rankUp.current();
        if (reduceMotion) {
          rankPop.setValue(1);
          return;
        }
        Animated.parallel([
          Animated.sequence([
            Animated.timing(flash, { toValue: 1, duration: 120, useNativeDriver: true }),
            Animated.timing(flash, { toValue: 0, duration: 480, useNativeDriver: true }),
          ]),
          timing(rankPop, POP_MS, Easing.out(Easing.back(2.5))),
        ]).start();
      });
    };
    const flight = Animated.sequence([
      Animated.delay(delayMs),
      timing(fly, reduceMotion ? 1 : IDENTITY_FLY_MS, Easing.inOut(Easing.cubic)),
    ]);
    flight.start(({ finished }) => finished && arrive());
    return () => {
      stopped = true;
      flight.stop();
      for (const value of [grow, pop, flash, rankPop]) value.stopAnimation();
    };
  }, []);

  const tones = getIdentityTrackTones(identity.color);
  const from = getVoteBar(start);
  const to = getVoteBar(end);
  const percent = (a: number, b: number) =>
    grow.interpolate({ inputRange: [0, 1], outputRange: [`${a * 100}%`, `${b * 100}%`] });
  const shown = stage === 'before' ? start : end;
  const lead = (() => {
    if (gained === 0) return 'Already voted today.';
    if (stage === 'rank') return `${fill.to} votes say so.`;
    return gained === 1 ? 'One more vote.' : `${gained} more votes.`;
  })();

  const { prefix, rest } = splitIdentityText(identity.text);

  return (
    <View
      style={styles.row}
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel={`${lead} ${prefix} ${rest}`}
    >
      <Animated.View
        style={{ transform: [{ scale: pop.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.16, 1] }) }] }}
      >
        <IconTile
          value={identity.icon}
          size={ICON_SIZE}
          radius={14}
          emojiSize={28}
        />
      </Animated.View>
      <View style={styles.texts}>
        <Text
          style={styles.lead}
          numberOfLines={1}
        >
          {lead} {prefix}
        </Text>
        <Text
          style={styles.text}
          numberOfLines={2}
        >
          {rest}
        </Text>
        <View
          style={[styles.track, { backgroundColor: tones.empty }]}
          onLayout={event => setTrackWidth(event.nativeEvent.layout.width)}
        >
          <Animated.View style={[styles.fill, { width: percent(from.fill, to.fill), backgroundColor: tones.fill }]} />
          <Animated.View
            style={[
              styles.fill,
              {
                left: percent(from.fill - from.today, to.fill - to.today),
                width: percent(from.today, to.today),
                backgroundColor: tones.today,
              },
            ]}
          />
          <Animated.View style={[StyleSheet.absoluteFill, styles.flash, { opacity: flash }]} />
        </View>
        <View style={styles.numbers}>
          <View style={styles.ranks}>
            <RankPill
              level={start.level}
              size="md"
              style={styles.pill}
            />
            {stage === 'rank' && (
              <>
                <Ionicons
                  name="arrow-forward"
                  size={15}
                  color={Colors.text.light}
                />
                <Animated.View style={{ transform: [{ scale: rankPop }] }}>
                  <RankPill
                    level={level}
                    size="lg"
                  />
                </Animated.View>
              </>
            )}
          </View>
          <View style={styles.count}>
            {gained > 0 && (
              <Animated.View style={{ opacity: pop, transform: [{ scale: pop }] }}>
                <Text style={[styles.plus, { color: identity.color }]}>+{gained}</Text>
              </Animated.View>
            )}
            <Text
              style={styles.countText}
              numberOfLines={1}
            >
              {shown.at}/{shown.of}
            </Text>
          </View>
        </View>
      </View>
      {gained > 0 && behaviorIcon != null && !reduceMotion && stage === 'before' && trackWidth > 0 && (
        <Animated.View
          style={[
            styles.flyer,
            {
              left: ICON_SIZE + styles.row.gap + trackWidth * from.fill - FLYER_SIZE / 2,
              opacity: fly.interpolate({ inputRange: [0, 0.01, 0.15, 1], outputRange: [0, 0, 1, 1] }),
              transform: [
                {
                  // Curves out to the side on its way up from the list
                  translateX: fly.interpolate({
                    inputRange: [0, 0.5, 1],
                    outputRange: [-trackWidth * from.fill * 0.6, 46, 0],
                  }),
                },
                { translateY: fly.interpolate({ inputRange: [0, 1], outputRange: [window.height * 0.5, 0] }) },
                { scale: fly.interpolate({ inputRange: [0, 0.2, 0.6, 1], outputRange: [0.6, 1.25, 1.1, 0.4] }) },
              ],
            },
          ]}
        >
          <AppIcon
            value={behaviorIcon}
            size={23}
          />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 7 },
  texts: { flex: 1, minWidth: 0 },
  lead: { color: Colors.text.secondary, fontSize: 13, lineHeight: 17 },
  text: { color: Colors.text.primary, fontSize: 16, lineHeight: 20, fontWeight: '700' },
  track: { height: 16, borderRadius: 8, overflow: 'hidden', marginTop: 7, marginBottom: 6 },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  flash: { backgroundColor: '#fff' },
  numbers: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 26, gap: 8 },
  ranks: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  pill: { alignSelf: 'center' },
  count: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  plus: { fontSize: 15, fontWeight: '800' },
  countText: { color: Colors.text.white, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  flyer: {
    position: 'absolute',
    bottom: 29,
    width: FLYER_SIZE,
    height: FLYER_SIZE,
    borderRadius: FLYER_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.bg.elevated,
  },
});
