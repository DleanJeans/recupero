import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Text } from '../../../components/text';
import { useMealFormUiStore } from '../../../store/meal-form-ui-store';
import { Colors } from '../../../utils/colors';
import { formatClockDuration } from '../../../utils/time-utils';

interface StepStopwatchProps {
  stepId: string;
  /** Time named in the step ("6 minutes"), shown as the target: "0:25/6:00". */
  targetMs?: number;
}

/** A step's own stopwatch: tap to start or pause, hold to reset. It only counts; nothing is logged. */
export function StepStopwatch({ stepId, targetMs }: StepStopwatchProps) {
  const watch = useMealFormUiStore(state => state.stopwatches[stepId]);
  const running = watch?.startedAt != null;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);
  const elapsed = watch ? watch.elapsedMs + (watch.startedAt != null ? now - watch.startedAt : 0) : 0;
  const over = targetMs != null && elapsed > targetMs;
  const shown = watch != null || targetMs != null;
  const label = `${formatClockDuration(elapsed)}${targetMs != null ? `/${formatClockDuration(targetMs)}` : ''}`;
  const color = over ? '#f87171' : running ? '#4ade80' : Colors.text.muted;
  return (
    <Pressable
      style={[styles.box, running && styles.boxRunning]}
      onPress={() => useMealFormUiStore.getState().toggleStopwatch(stepId, Date.now())}
      onLongPress={() => useMealFormUiStore.getState().resetStopwatch(stepId)}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={running ? `Pause stopwatch, ${label}` : `Start stopwatch, ${label}. Hold to reset`}
    >
      {shown && (
        <Text
          style={[styles.time, { color }]}
          numberOfLines={1}
        >
          {label}
        </Text>
      )}
      <Ionicons
        name={running ? 'pause' : 'stopwatch-outline'}
        size={running ? 16 : 20}
        color={over ? '#f87171' : '#4ade80'}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
    minHeight: 30,
    minWidth: 30,
    justifyContent: 'center',
    borderRadius: 15,
    paddingHorizontal: 4,
  },
  boxRunning: { backgroundColor: '#163322', paddingLeft: 12, paddingRight: 6 },
  time: { fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'], flexShrink: 0 },
});
