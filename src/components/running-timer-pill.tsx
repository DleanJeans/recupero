import React from 'react';
import { Platform, type StyleProp, StyleSheet, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { useNavLayout } from '../hooks/use-nav-layout';
import { useSidebarStore } from '../store/sidebar-store';
import { isTimerSessionActive, useTimerStore } from '../store/timer-store';
import { timerPillInSidebar } from '../utils/nav-layout-utils';
import { TimerPill } from './timer-pill';

interface RunningTimerPillProps {
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  /** Small chips side by side instead of full pills (Routines while scrolled down). */
  compact?: boolean;
  /** Rendered inside the web side rail/sidebar: false there hides the floating copy. */
  sidebar?: 'rail' | 'full';
}

/**
 * One pill per timer (the open one first, the others stacked below), floating over the bottom of the page while a timer
 * is running or waiting to be logged. Tapping another timer's pill opens it.
 * On Routines it sits above the Add behavior button instead (see DockingPills), and shrinks to small chips while the
 * list is scrolled down.
 */
export function RunningTimerPill({ onPress, style, compact = false, sidebar }: RunningTimerPillProps) {
  const sidebarOpen = useSidebarStore(state => state.open);
  const inSidebar = timerPillInSidebar(useNavLayout(), Platform.OS === 'web', sidebarOpen);
  const lockedBehaviorId = useTimerStore(s => s.lockedBehaviorId);
  const startTimestamp = useTimerStore(s => s.startTimestamp);
  const stopTimestamp = useTimerStore(s => s.stopTimestamp);
  const pendingLogBehaviorLogCount = useTimerStore(s => s.pendingLogBehaviorLogCount);
  const pausedAt = useTimerStore(s => s.pausedAt);
  const initialNotes = useTimerStore(s => s.initialNotes);
  const parked = useTimerStore(s => s.parked);
  const switchTo = useTimerStore(s => s.switchTo);
  const current =
    lockedBehaviorId != null && isTimerSessionActive({ startTimestamp, pausedAt })
      ? { lockedBehaviorId, startTimestamp, stopTimestamp, pendingLogBehaviorLogCount, pausedAt, initialNotes }
      : undefined;
  if (!current && parked.length === 0) return null;
  // On wide web windows the pills live in the sidebar (see SideNav), not floating over the page.
  if (inSidebar && !sidebar) return null;
  return (
    <Animated.View
      style={sidebar ? styles.sideColumn : compact ? styles.row : styles.column}
      pointerEvents="box-none"
    >
      {current && (
        <TimerPill
          session={current}
          onPress={onPress}
          style={compact ? undefined : style}
          compact={compact}
          fill={sidebar === 'full'}
          rail={sidebar === 'rail'}
        />
      )}
      {parked.map(session => (
        <TimerPill
          key={session.lockedBehaviorId}
          session={session}
          style={compact ? undefined : style}
          compact={compact}
          fill={sidebar === 'full'}
          rail={sidebar === 'rail'}
          onPress={() => {
            switchTo(session.lockedBehaviorId);
            onPress();
          }}
        />
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  column: { gap: 8 },
  sideColumn: { gap: 6, alignSelf: 'stretch' },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
});
