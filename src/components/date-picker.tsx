import { Ionicons } from '@expo/vector-icons';
import { parseISO } from 'date-fns';
import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { CalendarProps } from 'react-native-calendars';
import { Calendar } from 'react-native-calendars';
import { useSettingsStore } from '../store/settings-store';
import type { CalendarDayMetrics, CalendarDayMetricType } from '../utils/calendar-metrics';
import { Colors } from '../utils/colors';
import { describeDay, formatDateDisplay } from '../utils/date-utils';
import { Label } from '../utils/strings';
import { AppModal } from './app-modal';
import { CalendarMetricDay } from './calendar-metric-day';
import { Text } from './text';

interface DatePickerProps {
  selectedDate: string;
  maxDate?: string;
  minDate?: string;
  dayMetrics?: CalendarDayMetrics;
  dayMetricType?: CalendarDayMetricType;
  onSelect: (dateStr: string) => void;
  /** Small box with "Today", "Yesterday" or "Dec 3", for the one-row time strip. */
  compact?: boolean;
}

type CalendarDayComponentProps = React.ComponentProps<NonNullable<CalendarProps['dayComponent']>>;

export function DatePicker({
  selectedDate,
  maxDate,
  minDate,
  dayMetrics,
  dayMetricType,
  onSelect,
  compact,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const dayCutoffHour = useSettingsStore(s => s.dayCutoffHour);
  const dayDescription = describeDay(selectedDate, dayCutoffHour);
  const renderCalendarDay = useCallback(
    (props: CalendarDayComponentProps) => (
      <CalendarMetricDay
        {...props}
        metric={props.date ? dayMetrics?.[props.date.dateString] : undefined}
        metricType={dayMetricType}
      />
    ),
    [dayMetricType, dayMetrics],
  );

  const compactLabel =
    dayDescription === Label.TODAY || dayDescription === Label.YESTERDAY
      ? dayDescription
      : parseISO(selectedDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  return (
    <>
      {compact ? (
        <Pressable
          style={styles.compactField}
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`Selected date: ${formatDateDisplay(selectedDate)}`}
          accessibilityHint="Double tap to open the calendar."
        >
          <Ionicons
            name="calendar-outline"
            size={15}
            color={Colors.text.light}
          />
          <Text
            style={styles.compactText}
            numberOfLines={1}
          >
            {compactLabel}
          </Text>
        </Pressable>
      ) : (
        <Pressable
          style={styles.dateField}
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`Selected date: ${formatDateDisplay(selectedDate)}`}
          accessibilityHint="Double tap to open the calendar."
        >
          <View style={styles.dateTextGroup}>
            <Text
              style={styles.dateFieldText}
              numberOfLines={1}
            >
              {formatDateDisplay(selectedDate)}
            </Text>
            <Text
              style={styles.dateDescriptionText}
              numberOfLines={1}
            >
              {dayDescription}
            </Text>
          </View>
          <Ionicons
            name="calendar-outline"
            size={18}
            color={Colors.text.light}
          />
        </Pressable>
      )}

      <AppModal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.calendarOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setOpen(false)}
          />
          <View style={styles.calendarPopup}>
            <Calendar
              {...(maxDate ? { maxDate } : {})}
              {...(minDate ? { minDate } : {})}
              current={selectedDate}
              onDayPress={day => {
                onSelect(day.dateString);
                setOpen(false);
              }}
              markedDates={{
                [selectedDate]: {
                  selected: true,
                  selectedColor: Colors.text.primary,
                  selectedTextColor: Colors.bg.black,
                },
              }}
              {...(dayMetrics ? { dayComponent: renderCalendarDay } : {})}
              theme={{
                calendarBackground: Colors.bg.input,
                dayTextColor: Colors.text.primary,
                textDisabledColor: Colors.text.dim,
                monthTextColor: Colors.text.primary,
                arrowColor: Colors.text.primary,
                todayTextColor: Colors.text.light,
                selectedDayBackgroundColor: Colors.text.primary,
                selectedDayTextColor: Colors.bg.black,
              }}
            />
          </View>
        </View>
      </AppModal>
    </>
  );
}

const styles = StyleSheet.create({
  dateField: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.bg.input,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  compactField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 44,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: Colors.bg.input,
  },
  compactText: { color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
  // One line tall: on a narrow field the "Today" part wraps out of sight instead of breaking the date in two.
  dateTextGroup: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    alignContent: 'flex-start',
    columnGap: 8,
    height: 22,
    overflow: 'hidden',
  },
  dateFieldText: { color: Colors.text.primary, fontSize: 16, lineHeight: 22, fontWeight: '500' },
  dateDescriptionText: { color: Colors.text.light, fontSize: 10, lineHeight: 22, fontWeight: '600' },
  calendarOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  calendarPopup: { width: '100%', backgroundColor: Colors.bg.input, borderRadius: 16, overflow: 'hidden' },
});
