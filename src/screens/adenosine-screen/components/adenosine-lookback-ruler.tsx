import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { type NativeScrollEvent, type NativeSyntheticEvent, ScrollView, StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import { useMouseDragScroll } from '../../../hooks/use-mouse-drag-scroll';
import { Colors } from '../../../utils/colors';
import {
  clampLookbackDays,
  formatLookback,
  getRulerTicks,
  LOOKBACK_MAX_DAYS,
  LOOKBACK_MIN_DAYS,
  LOOKBACK_RULER_WIDTH,
  lookbackToOffset,
  offsetToLookback,
} from '../../../utils/lookback-ruler-utils';

/** The graph is recounted once the ruler rests this long, not on every scroll frame. */
const SETTLE_MS = 150;
const LABEL_WIDTH = 40;
const TICKS = getRulerTicks();

interface AdenosineLookbackRulerProps {
  days: number;
  onChange: (days: number) => void;
  /** Change it to stop the ruler and put it back on `days`. */
  resetKey?: number;
}

/** Look-back window picker: a ruler dragged under a fixed needle, with −/+ for single days. */
export function AdenosineLookbackRuler({ days, onChange, resetKey }: AdenosineLookbackRulerProps) {
  const scrollRef = useRef<ScrollView>(null);
  const [width, setWidth] = useState(0);
  const [shown, setShown] = useState(days);
  /** The days the ruler is already at, so only outside changes (chips, −/+) move it. */
  const rulerDays = useRef<number | undefined>(undefined);
  /** Offset set from code: scroll events still there aren't the user's. */
  const movedTo = useRef<number | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** A value the ruler shows that isn't saved yet. */
  const pending = useRef<number | undefined>(undefined);
  const save = useRef(onChange);
  save.current = onChange;
  const lastReset = useRef(resetKey);
  const rulerRef = useRef<View>(null);
  useMouseDragScroll(rulerRef, scrollRef);

  // Leaving while it glides keeps the value on screen.
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      if (pending.current != null) save.current(pending.current);
    },
    [],
  );

  useEffect(() => {
    setShown(days);
    const reset = lastReset.current !== resetKey;
    lastReset.current = resetKey;
    if (width === 0 || (!reset && rulerDays.current === days)) return;
    clearTimeout(timer.current);
    pending.current = undefined;
    rulerDays.current = days;
    movedTo.current = lookbackToOffset(days);
    scrollRef.current?.scrollTo({ x: movedTo.current, animated: false });
  }, [days, width, resetKey]);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = event.nativeEvent.contentOffset.x;
    if (movedTo.current != null && Math.abs(x - movedTo.current) < 2) return;
    movedTo.current = undefined;
    const next = offsetToLookback(x);
    rulerDays.current = next;
    setShown(next);
    clearTimeout(timer.current);
    pending.current = next;
    timer.current = setTimeout(() => {
      pending.current = undefined;
      onChange(next);
    }, SETTLE_MS);
  };
  const step = (delta: number) => onChange(clampLookbackDays(shown + delta));

  return (
    <View>
      {/* With larger text the −/+ row drops to its own line instead of cutting the label off. */}
      <View style={styles.head}>
        <Text style={styles.label}>Look back for sleeps</Text>
        <View style={styles.valueRow}>
          <Button
            variant="icon"
            onPress={() => step(-1)}
            disabled={shown <= LOOKBACK_MIN_DAYS}
            accessibilityLabel="Look back one day less"
          >
            <Ionicons
              name="remove-circle-outline"
              size={26}
              color={Colors.type.neutral}
            />
          </Button>
          <Text
            style={styles.value}
            numberOfLines={1}
          >
            {formatLookback(shown)}
          </Text>
          <Button
            variant="icon"
            onPress={() => step(1)}
            disabled={shown >= LOOKBACK_MAX_DAYS}
            accessibilityLabel="Look back one day more"
          >
            <Ionicons
              name="add-circle-outline"
              size={26}
              color={Colors.type.neutral}
            />
          </Button>
        </View>
      </View>
      <View
        ref={rulerRef}
        style={styles.ruler}
        onLayout={event => {
          rulerDays.current = undefined;
          setWidth(event.nativeEvent.layout.width);
        }}
      >
        {width > 0 && (
          <ScrollView
            ref={scrollRef}
            horizontal
            nestedScrollEnabled
            showsHorizontalScrollIndicator={false}
            scrollEventThrottle={16}
            // Android ignores a scrollTo made before the content is laid out.
            onContentSizeChange={() => {
              movedTo.current = lookbackToOffset(rulerDays.current ?? days);
              scrollRef.current?.scrollTo({ x: movedTo.current, animated: false });
            }}
            onScroll={onScroll}
          >
            {/* Half a view of space each side, so both ends can reach the needle. */}
            <View style={{ width: LOOKBACK_RULER_WIDTH + width, height: RULER_HEIGHT }}>
              {TICKS.map(tick => (
                <React.Fragment key={tick.days}>
                  <View style={[styles.tick, tick.label != null && styles.major, { left: width / 2 + tick.x }]} />
                  {tick.label != null && (
                    <Text
                      style={[styles.tickLabel, { left: width / 2 + tick.x - LABEL_WIDTH / 2 }]}
                      numberOfLines={1}
                    >
                      {tick.label}
                    </Text>
                  )}
                </React.Fragment>
              ))}
            </View>
          </ScrollView>
        )}
        <View
          style={[styles.needle, { left: width / 2 - 1.5 }]}
          pointerEvents="none"
        />
      </View>
    </View>
  );
}

const RULER_HEIGHT = 52;

const styles = StyleSheet.create({
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  valueRow: { flexDirection: 'row', alignItems: 'center' },
  label: { color: Colors.text.secondary, fontSize: 14 },
  value: {
    minWidth: 80,
    textAlign: 'center',
    color: Colors.type.neutral,
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  ruler: { height: RULER_HEIGHT },
  tick: { position: 'absolute', top: 6, width: 1, height: 14, backgroundColor: Colors.text.faint },
  major: { height: 24, backgroundColor: Colors.text.muted },
  tickLabel: {
    position: 'absolute',
    top: 34,
    width: LABEL_WIDTH,
    textAlign: 'center',
    color: Colors.text.muted,
    fontSize: 11,
  },
  needle: {
    position: 'absolute',
    top: 0,
    width: 3,
    height: 32,
    borderRadius: 2,
    backgroundColor: Colors.type.neutral,
  },
});
