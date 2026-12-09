import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import React, { memo, useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useSettingsStore } from '../../../store/settings-store';
import { Colors } from '../../../utils/colors';
import { formatTime, isTime24Hour, splitTimePeriod } from '../../../utils/time-utils';

interface TimePickerProps {
  label: string;
  hour: number;
  minute: number;
  second?: number;
  maxHour: number;
  maxMinute: number;
  maxSecond?: number;
  /** Pass the picked time through unclamped so the caller can warn about it. */
  passThroughOverMax?: boolean;
  showSeconds?: boolean;
  /** Called with the picked time of day in seconds. */
  onTimeChange: (totalSeconds: number) => void;
  /** Boxed time with no label, for the one-row time strip. */
  compact?: boolean;
  /** Small marker after the time, e.g. "+1" for an end on the next day. */
  suffix?: string;
}

function TimePickerComponent({
  label,
  hour,
  minute,
  maxHour,
  maxMinute,
  passThroughOverMax,
  onTimeChange,
  compact,
  suffix,
}: TimePickerProps) {
  useSettingsStore(state => state.timeFormat); // re-render when the format changes
  const handleOpen = useCallback(() => {
    DateTimePickerAndroid.open({
      mode: 'time',
      display: 'clock',
      is24Hour: isTime24Hour(),
      value: new Date(2000, 0, 1, hour, minute),
      onChange: (event, picked) => {
        if (event.type !== 'set' || !picked) return;
        const total = picked.getHours() * 3600 + picked.getMinutes() * 60;
        onTimeChange(passThroughOverMax ? total : Math.min(total, maxHour * 3600 + maxMinute * 60));
      },
    });
  }, [hour, minute, maxHour, maxMinute, onTimeChange, passThroughOverMax]);

  const formatted = formatTime(new Date(2000, 0, 1, hour, minute).getTime());
  const { clock, period } = splitTimePeriod(formatted);

  if (compact) {
    return (
      <Pressable
        onPress={handleOpen}
        accessibilityRole="button"
        accessibilityLabel={`${label} time ${formatted}${suffix ? ', next day' : ''}`}
        style={styles.compactBox}
      >
        <Text
          style={styles.compactText}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
        >
          {clock}
          {period ? <Text style={styles.period}> {period}</Text> : null}
          {suffix ? <Text style={styles.suffix}> {suffix}</Text> : null}
        </Text>
      </Pressable>
    );
  }

  return (
    <>
      <Text style={styles.sectionLabel}>{label}</Text>
      <View style={styles.timeRow}>
        <Pressable
          onPress={handleOpen}
          accessibilityLabel={`${label} time`}
          hitSlop={8}
        >
          <Text
            style={styles.timeText}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {formatTime(new Date(2000, 0, 1, hour, minute).getTime())}
          </Text>
        </Pressable>
      </View>
    </>
  );
}

export const TimePicker = memo(TimePickerComponent);

const styles = StyleSheet.create({
  sectionLabel: {
    color: Colors.text.light,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 10,
    textAlign: 'center',
  },
  timeRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'center', marginBottom: 16 },
  compactBox: {
    flex: 1,
    minWidth: 0,
    height: 44,
    borderRadius: 10,
    backgroundColor: Colors.bg.input,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  compactText: {
    color: Colors.text.primary,
    fontSize: 20,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  period: {
    color: Colors.text.light,
    fontSize: 12,
    fontWeight: '700',
  },
  suffix: {
    color: Colors.text.light,
    fontSize: 12,
    fontWeight: '700',
  },
  timeText: {
    color: Colors.text.primary,
    fontSize: 28,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
