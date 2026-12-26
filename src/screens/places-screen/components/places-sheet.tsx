import React, { useEffect, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import { Colors } from '../../../utils/colors';

export const SHEET_PEEK = 200;

interface PlacesSheetProps {
  /** 'list' drags between three heights; 'content' is as tall as what's inside. */
  mode: 'list' | 'content';
  /** Height of the area the sheet sits in. */
  areaHeight: number;
  bottomInset: number;
  /** Docked under the header, so the keyboard can't cover it. */
  docked?: boolean;
  /** Opens the list all the way, e.g. for search results. */
  expanded?: boolean;
  onHeight: (height: number) => void;
  children: React.ReactNode;
}

type Stop = 'peek' | 'half' | 'full';
const STOPS: Stop[] = ['peek', 'half', 'full'];

/** The pull-up panel over the map. Drag its handle (or tap it) to see more of the list. */
export function PlacesSheet({ mode, areaHeight, bottomInset, docked, expanded, onHeight, children }: PlacesSheetProps) {
  const [stop, setStop] = useState<Stop>('peek');
  const [dragHeight, setDragHeight] = useState<number>();
  const full = Math.max(SHEET_PEEK, areaHeight - 40);
  const heights: Record<Stop, number> = {
    peek: Math.min(full, SHEET_PEEK + bottomInset),
    half: Math.min(full, Math.round(areaHeight * 0.55)),
    full,
  };
  const listHeight = dragHeight ?? (expanded ? heights.full : heights[stop]);

  // The responder is made once, so it reads the latest values from here
  const latest = useRef({ stop, heights, listHeight });
  latest.current = { stop, heights, listHeight };
  const start = useRef(0);

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        start.current = latest.current.listHeight;
      },
      onPanResponderMove: (_, gesture) => {
        const { heights: at } = latest.current;
        setDragHeight(Math.max(at.peek - 40, Math.min(at.full, start.current - gesture.dy)));
      },
      onPanResponderRelease: (_, gesture) => {
        const { stop: from, heights: at } = latest.current;
        let index = STOPS.indexOf(from);
        if (Math.abs(gesture.dy) < 6) index = index === 0 ? 1 : 0;
        else {
          const height = start.current - gesture.dy;
          index = STOPS.reduce(
            (best, name, i) => (Math.abs(at[name] - height) < Math.abs(at[STOPS[best]] - height) ? i : best),
            0,
          );
          // A short flick still moves one step
          if (STOPS[index] === from && Math.abs(gesture.dy) > 40)
            index = Math.max(0, Math.min(2, index - Math.sign(gesture.dy)));
        }
        setStop(STOPS[index]);
        setDragHeight(undefined);
      },
    }),
  ).current;

  useEffect(() => {
    if (mode === 'list') onHeight(heights.peek);
  }, [mode, heights.peek, onHeight]);

  return (
    <View
      style={[
        styles.sheet,
        docked ? styles.docked : styles.bottom,
        mode === 'list' ? { height: docked ? full : listHeight } : { maxHeight: docked ? '75%' : full },
      ]}
      // Always set: web doesn't watch a view that gains onLayout later
      onLayout={event => {
        if (mode === 'content') onHeight(event.nativeEvent.layout.height);
      }}
    >
      {mode === 'list' && !docked ? (
        <View
          style={styles.grab}
          {...responder.panHandlers}
          accessibilityRole="button"
          accessibilityLabel="Show more or less of the list"
          onAccessibilityTap={() => setStop(stop === 'peek' ? 'half' : 'peek')}
        >
          <View style={styles.grabBar} />
        </View>
      ) : (
        <View style={styles.spacer} />
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { position: 'absolute', left: 0, right: 0, backgroundColor: Colors.bg.primary, overflow: 'hidden' },
  // Every corner is always set: on Android a radius that gets removed can blank a view that hides overflow
  bottom: {
    bottom: 0,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  docked: {
    top: 0,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  grab: { height: 26, alignItems: 'center', justifyContent: 'center' },
  grabBar: { width: 38, height: 4, borderRadius: 4, backgroundColor: Colors.bg.elevated },
  spacer: { height: 14 },
});
