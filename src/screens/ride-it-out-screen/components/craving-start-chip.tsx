import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { TimeOfDayButton } from '../../../components/time-of-day-button';
import { Colors } from '../../../utils/colors';
import { formatTime } from '../../../utils/time-utils';
import { resolveTimerStart } from '../../../utils/timer-utils';

interface CravingStartChipProps {
  startedAt: number;
  onChange: (startedAt: number) => void;
}

/** "Started 12:21 AM ✎" under the stopwatch; tap to pick when the craving began. A time after now means yesterday. */
export function CravingStartChip({ startedAt, onChange }: CravingStartChipProps) {
  const pick = (hours: number, minutes: number) => onChange(resolveTimerStart(startedAt, hours, minutes, Date.now()));
  const android = process.env.EXPO_OS === 'android';
  return (
    <View style={styles.row}>
      {!android && <Text style={styles.text}>Started</Text>}
      <TimeOfDayButton
        value={startedAt}
        onPick={pick}
        label={`Started ${formatTime(startedAt)} ✎`}
        accessibilityLabel={`Started at ${formatTime(startedAt)}. Change start time`}
        style={styles.chip}
        textStyle={styles.text}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', paddingHorizontal: 4 },
  chip: { borderRadius: 9, paddingHorizontal: 11, paddingVertical: 6 },
  text: { color: Colors.text.light, fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
