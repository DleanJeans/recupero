import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFloatingInsets } from '../hooks/use-floating-insets';
import { useFloatingPillsStore } from '../store/floating-pills-store';
import { PlaceVisitPills } from './place-visit-pills';
import { RestTimerPill } from './rest-timer-pill';
import { RunningTimerPill } from './running-timer-pill';
import { UpdateReadyPill } from './update-ready-pill';

const GAP_BELOW = 8;

interface NavFloatingPillsProps {
  onTimerPress: () => void;
  onRestPress: (behaviorId: string) => void;
  /** Width of the rail or sidebar, so the pills centre over the page beside it. */
  sideNavWidth: number;
}

/** Update/timer/rest pills hovering at the bottom of the page, with nothing behind them. Routines has its own (see home-screen). */
export function NavFloatingPills({ onTimerPress, onRestPress, sideNavWidth }: NavFloatingPillsProps) {
  const insets = useSafeAreaInsets();
  const sideInsets = useFloatingInsets(0, sideNavWidth);
  const setHeight = useFloatingPillsStore(state => state.setHeight);
  // Gone with the pills, on screens that show none
  useEffect(() => () => setHeight(0), [setHeight]);
  return (
    <View
      style={[styles.container, sideInsets, { bottom: insets.bottom + GAP_BELOW }]}
      pointerEvents="box-none"
      onLayout={event => setHeight(event.nativeEvent.layout.height)}
    >
      <UpdateReadyPill />
      <RunningTimerPill onPress={onTimerPress} />
      <PlaceVisitPills />
      <RestTimerPill onPress={onRestPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { position: 'absolute', gap: 8 },
});
