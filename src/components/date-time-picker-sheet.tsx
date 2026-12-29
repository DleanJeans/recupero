import DateTimePicker from '@react-native-community/datetimepicker';
import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../utils/colors';
import {
  cancelDateTimePicker,
  clampPickerValue,
  confirmDateTimePicker,
  type DateTimePickerOptions,
  timeWheelsLocale,
} from '../utils/date-time-picker';
import { isTime24Hour } from '../utils/time-utils';
import { Text } from './text';

interface DateTimePickerSheetProps {
  request: DateTimePickerOptions;
}

/**
 * iPhone bottom sheet with Apple's calendar (dates) or wheels (times, birthdays) under Cancel and Done. Give it a new
 * key for each request.
 */
export function DateTimePickerSheet({ request }: DateTimePickerSheetProps) {
  const insets = useSafeAreaInsets();
  const [initial] = useState(() => clampPickerValue(request));
  // Not fed back into the picker: setting its date again stops a wheel that is still turning
  const picked = useRef(initial);
  const isTime = request.mode === 'time';
  const wheels = isTime || request.wheels;

  return (
    <View
      style={[styles.sheet, { paddingBottom: 12 + insets.bottom }]}
      accessibilityViewIsModal
    >
      <View style={styles.bar}>
        <Pressable
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          onPress={() => cancelDateTimePicker(request)}
          accessibilityRole="button"
        >
          <Text
            style={styles.actionText}
            numberOfLines={1}
          >
            Cancel
          </Text>
        </Pressable>
        <Text
          style={styles.title}
          numberOfLines={1}
          accessibilityRole="header"
        >
          {request.title}
        </Text>
        <Pressable
          style={({ pressed }) => [styles.action, styles.actionEnd, pressed && styles.pressed]}
          onPress={() => confirmDateTimePicker(request, picked.current)}
          accessibilityRole="button"
        >
          <Text
            style={[styles.actionText, styles.done]}
            numberOfLines={1}
          >
            {request.hasNextStep ? 'Next' : 'Done'}
          </Text>
        </Pressable>
      </View>
      <View style={[styles.picker, { minHeight: wheels ? WHEELS_HEIGHT : CALENDAR_HEIGHT }]}>
        <DateTimePicker
          value={initial}
          mode={request.mode}
          display={wheels ? 'spinner' : 'inline'}
          minimumDate={request.minimumDate}
          maximumDate={request.maximumDate}
          locale={isTime ? timeWheelsLocale(isTime24Hour()) : undefined}
          themeVariant="dark"
          accentColor={ACCENT}
          onValueChange={(_, date) => {
            picked.current = date;
          }}
        />
      </View>
    </View>
  );
}

const ACCENT = '#5ab0ff';
/** The usual heights of Apple's pickers, so the sheet doesn't grow once the picker has measured itself. */
const WHEELS_HEIGHT = 216;
const CALENDAR_HEIGHT = 330;

const styles = StyleSheet.create({
  sheet: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    backgroundColor: '#262626',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 14,
    paddingTop: 8,
  },
  bar: { flexDirection: 'row', alignItems: 'center' },
  action: { minWidth: 76, minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  actionEnd: { alignItems: 'flex-end' },
  actionText: { color: ACCENT, fontSize: 16 },
  done: { fontWeight: '700' },
  pressed: { opacity: 0.6 },
  title: { flex: 1, color: Colors.text.primary, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  picker: { alignItems: 'center', justifyContent: 'center' },
});
