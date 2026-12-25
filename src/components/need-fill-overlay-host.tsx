import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFloatingInsets } from '../hooks/use-floating-insets';
import { useNeedLevels } from '../hooks/use-need-levels';
import { useIsWide } from '../hooks/use-wide-layout';
import { useBehaviorStore } from '../store/behavior-store';
import { useNeedFillPreviewStore } from '../store/need-fill-preview-store';
import { useNeedsStore } from '../store/needs-store';
import type { NeedId } from '../types/need';
import { Colors } from '../utils/colors';
import {
  getNeedFills,
  mergeNeedFills,
  NEED_FILL_MAX_AGE_MS,
  NEED_FILL_TOP_OFFSET,
  NEED_FILL_WIDE_MAX_WIDTH,
  type NeedFill,
} from '../utils/need-fill-utils';
import { NEED_FILL_ANIMATION_MS, NeedFillOverlayRow } from './need-fill-overlay-row';

const SLIDE_MS = 320;
const HOLD_MS = 1200;
const ROW_STAGGER_MS = 150;
const HIDDEN_OFFSET = -300;
const EDGE_GAP = 10;

interface Props {
  /** Fills show only while this is true (the Routines screen is in front). */
  active: boolean;
  /** Width of the side rail or sidebar; the card centres over the page beside it. */
  sideNavWidth?: number;
}

/**
 * Slides a card down from just below the headers when a log fills needs: each need's bar fills up while its % counts up.
 * A behaviour's side effect that lowers a need shows the same way, draining instead.
 * A log made on the log screen waits until Routines is back in front.
 */
export function NeedFillOverlayHost({ active, sideNavWidth = 0 }: Props) {
  const insets = useSafeAreaInsets();
  const sideInsets = useFloatingInsets(EDGE_GAP, sideNavWidth);
  const { needs } = useNeedLevels();
  const behaviors = useBehaviorStore(state => state.behaviors);
  const configs = useNeedsStore(state => state.needs);
  const previous = useRef<Map<NeedId, number> | undefined>(undefined);
  const previousEffectAt = useRef<Map<NeedId, number | undefined>>(new Map());
  const waiting = useRef<{ fills: NeedFill[]; at: number }>({ fills: [], at: 0 });
  const [shown, setShown] = useState<NeedFill[]>([]);
  const slide = useRef(new Animated.Value(HIDDEN_OFFSET)).current;
  const showing = shown.length > 0;
  const wide = useIsWide();
  const preview = useNeedFillPreviewStore(state => state.preview);

  // A sample from Settings plays as soon as Routines is in front.
  useEffect(() => {
    if (!preview || !active) return;
    useNeedFillPreviewStore.getState().clearPreview();
    setShown(preview);
  }, [preview, active]);

  // Compare each refresh with the last one; the first only seeds, so app start shows nothing.
  useEffect(() => {
    if (previous.current) {
      const fills = getNeedFills(previous.current, needs, previousEffectAt.current, behaviors);
      if (fills.length > 0) {
        waiting.current = { fills: mergeNeedFills(waiting.current.fills, fills), at: Date.now() };
      }
    }
    previous.current = new Map(needs.flatMap(need => (need.level == null ? [] : [[need.id, need.level] as const])));
    previousEffectAt.current = new Map(needs.map(need => [need.id, need.lastEffectAt] as const));
    if (!active || showing || waiting.current.fills.length === 0) return;
    const { fills, at } = waiting.current;
    waiting.current = { fills: [], at: 0 };
    if (Date.now() - at <= NEED_FILL_MAX_AGE_MS) setShown(fills);
  }, [needs, active, showing, behaviors]);

  useEffect(() => {
    if (!showing) return;
    slide.setValue(HIDDEN_OFFSET);
    const rowsMs = NEED_FILL_ANIMATION_MS + ROW_STAGGER_MS * shown.length;
    const run = Animated.sequence([
      Animated.timing(slide, {
        toValue: 0,
        duration: SLIDE_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.delay(rowsMs + HOLD_MS),
      Animated.timing(slide, {
        toValue: HIDDEN_OFFSET,
        duration: SLIDE_MS,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    run.start(({ finished }) => {
      if (finished) setShown([]);
    });
    return () => run.stop();
  }, [showing, shown.length, slide]);

  if (!showing) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.card,
        !wide && sideInsets,
        wide && [styles.cardWide, { marginLeft: (sideNavWidth - NEED_FILL_WIDE_MAX_WIDTH) / 2 }],
        { top: insets.top + NEED_FILL_TOP_OFFSET, transform: [{ translateY: slide }] },
      ]}
    >
      {shown.map((fill, index) => (
        <NeedFillOverlayRow
          key={fill.needId}
          fill={fill}
          config={configs[fill.needId]}
          delayMs={SLIDE_MS + index * ROW_STAGGER_MS}
        />
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    left: EDGE_GAP,
    right: EDGE_GAP,
    backgroundColor: Colors.bg.darker,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 14,
    paddingVertical: 8,
    elevation: 8,
  },
  // Compact toast centred at the top instead of a full-width bar.
  cardWide: {
    left: '50%',
    right: undefined,
    width: NEED_FILL_WIDE_MAX_WIDTH,
  },
});
