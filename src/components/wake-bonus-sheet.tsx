import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWakeBonusAt } from '../hooks/use-wake-bonus-now';
import { useWakeBonusSheetStore } from '../store/wake-bonus-sheet-store';
import { useWakeBonusStore } from '../store/wake-bonus-store';
import { Colors } from '../utils/colors';
import { formatDuration, formatTime } from '../utils/time-utils';
import {
  formatWakeMultiplier,
  getHoursToNextStep,
  getHoursUntilBelow,
  getWakeCurvePoints,
  getWakeMultiplierAt,
  getWakeTone,
  WAKE_START_MULTIPLIER,
  WAKE_TONE_COLORS,
} from '../utils/wake-bonus-utils';
import { AppModal } from './app-modal';
import { Text } from './text';
import { WakeBonusChip } from './wake-bonus-chip';

const MS_PER_HOUR = 3_600_000;
const CURVE_HOURS = 26;
const CURVE_HEIGHT = 84;

interface Row {
  label: string;
  value: string;
}

interface Props {
  onOpenSettings: () => void;
}

/** Explains the wake-up bonus at a moment: the day's curve, when you woke, sleep vs target, naps and the next drop. */
export function WakeBonusSheet({ onOpenSettings }: Props) {
  const at = useWakeBonusSheetStore(s => s.at);
  const close = useWakeBonusSheetStore(s => s.close);
  const insets = useSafeAreaInsets();
  const plateauHours = useWakeBonusStore(s => s.plateauHours);
  const targetSleepHours = useWakeBonusStore(s => s.targetSleepHours);
  const enabled = useWakeBonusStore(s => s.enabled);
  const state = useWakeBonusAt(at ?? 0);
  const points = useMemo(() => getWakeCurvePoints(plateauHours, CURVE_HOURS), [plateauHours]);
  const isNow = at != null && Math.abs(at - Date.now()) < 2 * 60_000;

  const rows: Row[] = [];
  if (state) {
    const { anchor, clock, multiplier } = state;
    const ts = state.now;
    rows.push({
      label: anchor.kind === 'nap' ? 'Woke from a nap' : 'Woke up',
      value: `${formatTime(anchor.end)} · ${formatDuration(ts - anchor.end)} ago`,
    });
    if (anchor.kind === 'sleep') {
      rows.push({
        label: 'Slept',
        value: `${formatDuration(anchor.asleepHours * MS_PER_HOUR)} of ${targetSleepHours}h · started ${formatWakeMultiplier(getWakeMultiplierAt(anchor.clock, plateauHours))}`,
      });
    } else {
      rows.push({
        label: 'Nap',
        value: `${formatDuration(anchor.asleepHours * MS_PER_HOUR)} · ${formatDuration(anchor.adjustHours * MS_PER_HOUR)} back`,
      });
    }
    const next = getHoursToNextStep(clock, plateauHours);
    if (next != null) {
      rows.push({
        label: 'Next step',
        value: `${formatWakeMultiplier(getWakeMultiplierAt(clock + next, plateauHours))} at ${formatTime(ts + next * MS_PER_HOUR)}`,
      });
    }
    const belowOne = getHoursUntilBelow(clock, plateauHours, 1);
    if (belowOne != null && belowOne > 0 && multiplier >= 1) {
      rows.push({ label: 'Below ×1.00', value: `from ${formatTime(ts + belowOne * MS_PER_HOUR)}` });
    }
  }

  return (
    <AppModal
      visible={at != null}
      transparent
      animationType="fade"
      onRequestClose={close}
      statusBarTranslucent
    >
      <Pressable
        style={styles.backdrop}
        onPress={close}
        accessibilityLabel="Close"
      />
      <View style={[styles.sheet, { paddingBottom: 20 + insets.bottom }]}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.titleRow}>
            {state ? (
              <WakeBonusChip
                multiplier={state.multiplier}
                at={state.now}
              />
            ) : null}
            <Text
              style={styles.title}
              numberOfLines={1}
            >
              Wake-up bonus{isNow || !state ? '' : ` at ${formatTime(state.now)}`}
            </Text>
          </View>
          <View style={styles.chart}>
            <View style={styles.bars}>
              {points.map(point => {
                const current = state && Math.abs(point.h - state.clock) < 0.125;
                const tone = WAKE_TONE_COLORS[getWakeTone(point.m)];
                return (
                  <View
                    key={point.h}
                    style={[
                      styles.bar,
                      {
                        height: Math.max(2, (point.m / WAKE_START_MULTIPLIER) * CURVE_HEIGHT),
                        backgroundColor: current ? Colors.text.primary : tone.fg,
                        opacity: current ? 1 : 0.55,
                      },
                    ]}
                  />
                );
              })}
            </View>
            <View
              style={[styles.oneLine, { bottom: 18 + CURVE_HEIGHT / WAKE_START_MULTIPLIER }]}
              pointerEvents="none"
            />
            <View style={styles.axis}>
              {[0, 4, 8, 12, 16, 20, 24].map(h => (
                <Text
                  key={h}
                  style={styles.axisText}
                  numberOfLines={1}
                >
                  {h}h
                </Text>
              ))}
            </View>
          </View>
          {!enabled ? (
            <Text style={styles.note}>The wake-up bonus is off. Logs earn their normal XP.</Text>
          ) : state ? (
            rows.map(row => (
              <View
                key={row.label}
                style={styles.row}
              >
                <Text
                  style={styles.rowLabel}
                  numberOfLines={1}
                >
                  {row.label}
                </Text>
                <Text
                  style={styles.rowValue}
                  numberOfLines={1}
                >
                  {row.value}
                </Text>
              </View>
            ))
          ) : (
            <Text style={styles.note}>
              No sleep logged in the 48 hours before this, so logs here earn their normal XP.
            </Text>
          )}
          <Text style={styles.note}>
            Logs earn more XP soon after you wake: ×2 at first, ×1 around 9h awake, ×0.5 at 16h and ×0.1 if you stay up
            all night. Sleep your {targetSleepHours}h target to start at ×2. Naps wind it back a little. Timed sessions
            use their average.
          </Text>
          <Pressable
            style={({ pressed }) => [styles.link, pressed && styles.pressed]}
            onPress={() => {
              close();
              onOpenSettings();
            }}
            accessibilityRole="button"
          >
            <Text style={styles.linkText}>Wake-up bonus settings ›</Text>
          </Pressable>
        </ScrollView>
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    backgroundColor: Colors.bg.darker,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
  },
  content: { padding: 18, gap: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { color: Colors.text.primary, fontSize: 18, fontWeight: '700', flexShrink: 1 },
  chart: { backgroundColor: Colors.bg.dark, borderRadius: 12, padding: 10, paddingBottom: 4 },
  bars: { height: CURVE_HEIGHT, flexDirection: 'row', alignItems: 'flex-end', gap: 1 },
  bar: { flex: 1, borderRadius: 1 },
  oneLine: { position: 'absolute', left: 10, right: 10, height: 1, backgroundColor: Colors.text.dim },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4, height: 14 },
  axisText: { color: Colors.text.faint, fontSize: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  rowLabel: { color: Colors.text.muted, fontSize: 13, flexShrink: 0 },
  rowValue: { color: Colors.text.lightest, fontSize: 13, flexShrink: 1, textAlign: 'right' },
  note: { color: Colors.text.faint, fontSize: 12, lineHeight: 17 },
  link: { paddingVertical: 6 },
  linkText: { color: '#4a9eff', fontSize: 14, fontWeight: '600' },
  pressed: { opacity: 0.7 },
});
