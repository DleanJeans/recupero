import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { type GestureResponderEvent, StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import { useDiscardGuard } from '../../../hooks/use-discard-guard';
import { useSettingsStore } from '../../../store/settings-store';
import { Colors } from '../../../utils/colors';
import {
  clampCutoffHour,
  formatCutoffHour,
  MAX_CUTOFF_HOUR,
  MIN_CUTOFF_HOUR,
  nextCutoffDraft,
} from '../../../utils/day-cutoff-utils';

const THUMB_SIZE = 24;

export function DayCutoffPicker() {
  const { dayCutoffHour, setDayCutoffHour, timeFormat } = useSettingsStore();
  const sliderRef = useRef<View>(null);
  const [trackX, setTrackX] = useState(0);
  const [trackWidth, setTrackWidth] = useState(0);
  // A drag or tap only previews: the cut-off moves days around, so nothing is saved until Save
  const [draft, setDraft] = useState<number | null>(null);
  const hour = draft ?? dayCutoffHour;
  const dirty = hour !== dayCutoffHour;
  useDiscardGuard(dirty);
  const label = useMemo(() => formatCutoffHour(hour, timeFormat), [hour, timeFormat]);
  const progress = hour / MAX_CUTOFF_HOUR;
  const thumbLeft = trackWidth > 0 ? progress * trackWidth - THUMB_SIZE / 2 : -THUMB_SIZE / 2;

  const preview = useCallback((next: number) => setDraft(nextCutoffDraft(next, dayCutoffHour)), [dayCutoffHour]);

  const updateFromX = useCallback(
    (x: number) => {
      if (trackWidth <= 0) return;
      preview((x / trackWidth) * MAX_CUTOFF_HOUR);
    },
    [preview, trackWidth],
  );

  const handleResponder = useCallback(
    (event: GestureResponderEvent) => {
      updateFromX(event.nativeEvent.pageX - trackX);
    },
    [trackX, updateFromX],
  );

  const measureSlider = useCallback(() => {
    sliderRef.current?.measure((_x, _y, width, _height, pageX) => {
      setTrackX(pageX);
      setTrackWidth(width);
    });
  }, []);

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>DAY CUTOFF</Text>
      <View style={styles.card}>
        <View style={styles.valueRow}>
          <Text style={styles.label}>Start new day at</Text>
          <Text style={[styles.value, dirty && styles.valueUnsaved]}>{label}</Text>
        </View>

        <View
          ref={sliderRef}
          style={styles.sliderHitArea}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Day cutoff"
          accessibilityValue={{ min: MIN_CUTOFF_HOUR, max: MAX_CUTOFF_HOUR, now: hour, text: label }}
          accessibilityActions={[{ name: 'decrement' }, { name: 'increment' }]}
          onAccessibilityAction={event => {
            if (event.nativeEvent.actionName === 'increment') {
              preview(hour + 1);
            }
            if (event.nativeEvent.actionName === 'decrement') {
              preview(hour - 1);
            }
          }}
          onLayout={measureSlider}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderStart={measureSlider}
          onResponderGrant={handleResponder}
          onResponderMove={handleResponder}
        >
          <View style={styles.track}>
            <View style={[styles.trackFill, { width: `${progress * 100}%` }]} />
          </View>
          <View style={[styles.thumb, { left: thumbLeft }]} />
        </View>

        <View style={styles.rangeRow}>
          <Text style={styles.rangeLabel}>{formatCutoffHour(MIN_CUTOFF_HOUR, timeFormat)}</Text>
          {dirty ? (
            <View style={styles.actions}>
              <Button
                variant="icon"
                onPress={() => setDraft(null)}
                accessibilityLabel="Undo"
              >
                <MaterialCommunityIcons
                  name="undo"
                  size={22}
                  color={Colors.text.light}
                />
              </Button>
              <Button
                variant="primary"
                size="sm"
                style={styles.save}
                onPress={() => {
                  setDayCutoffHour(hour);
                  setDraft(null);
                }}
              >
                Save
              </Button>
            </View>
          ) : null}
          <Text style={styles.rangeLabel}>{formatCutoffHour(MAX_CUTOFF_HOUR, timeFormat)}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 24, marginHorizontal: 16 },
  sectionTitle: {
    color: Colors.text.faint,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginLeft: 4,
  },
  card: {
    backgroundColor: Colors.bg.card,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 4,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  label: {
    color: Colors.text.secondary,
    fontSize: 15,
    flex: 1,
  },
  value: {
    color: Colors.text.primary,
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  sliderHitArea: {
    height: 44,
    justifyContent: 'center',
  },
  track: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: Colors.bg.input,
  },
  trackFill: {
    height: '100%',
    backgroundColor: Colors.text.primary,
  },
  thumb: {
    position: 'absolute',
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: Colors.text.primary,
    borderWidth: 3,
    borderColor: Colors.bg.card,
  },
  valueUnsaved: { color: Colors.type.neutral },
  // Always as tall as its buttons, so nothing below moves when they show
  rangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  actions: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    pointerEvents: 'box-none',
  },
  save: { paddingHorizontal: 18 },
  rangeLabel: {
    color: Colors.text.faint,
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
