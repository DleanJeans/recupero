import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useDateTimePickerStore } from '../store/date-time-picker-store';
import { isTime24Hour } from './time-utils';

export interface DateTimePickerOptions {
  mode: 'date' | 'time';
  value: Date;
  /** Heading of the iPhone sheet, e.g. "Start". */
  title: string;
  minimumDate?: Date;
  maximumDate?: Date;
  /** iPhone: pick the date on wheels instead of a calendar, for dates many years back. */
  wheels?: boolean;
  /** iPhone: onPick opens another picker right away, so the button reads Next and the sheet stays up. */
  hasNextStep?: boolean;
  /** Android: how the dialog draws the time. */
  display?: 'clock';
  /** Called with the picked date. Not called when the picker is cancelled. */
  onPick: (date: Date) => void;
}

/**
 * Asks for a date or a time: the system dialog on Android, the browser's own input on the web
 * (src/web/date-time-picker-shim.ts) and a bottom sheet with Apple's calendar or wheels on iPhone, where
 * DateTimePickerAndroid.open does nothing.
 */
export function openDateTimePicker(options: DateTimePickerOptions) {
  if (process.env.EXPO_OS === 'ios') {
    useDateTimePickerStore.getState().open(options);
    return;
  }
  const { mode, value, minimumDate, maximumDate, display, onPick } = options;
  DateTimePickerAndroid.open({
    mode,
    value,
    ...(minimumDate && { minimumDate }),
    ...(maximumDate && { maximumDate }),
    ...(display && { display }),
    ...(mode === 'time' && { is24Hour: isTime24Hour() }),
    onChange: (event, date) => {
      if (event.type === 'set' && date) onPick(date);
    },
  });
}

/** Done or Next on the iPhone sheet. onPick may open the next picker, so the sheet's request is cleared before it. */
export function confirmDateTimePicker(request: DateTimePickerOptions, picked: Date) {
  const { request: current, close } = useDateTimePickerStore.getState();
  // A second tap while the sheet slides away
  if (current !== request) return;
  close();
  request.onPick(mergePicked(request.mode, request.value, picked));
}

/** Cancel, or a tap outside, on the iPhone sheet. */
export function cancelDateTimePicker(request: DateTimePickerOptions) {
  const { request: current, close } = useDateTimePickerStore.getState();
  if (current === request) close();
}

/** A picked day keeps the clock time of base, and a picked time keeps its day. */
export function mergePicked(mode: 'date' | 'time', base: Date, picked: Date): Date {
  const merged = new Date(base.getTime());
  if (mode === 'date') merged.setFullYear(picked.getFullYear(), picked.getMonth(), picked.getDate());
  else merged.setHours(picked.getHours(), picked.getMinutes(), 0, 0);
  return merged;
}

/** The date the sheet opens on: inside the allowed range, so Done can't return a day the picker doesn't offer. */
export function clampPickerValue({ value, minimumDate, maximumDate }: DateTimePickerOptions): Date {
  if (minimumDate && value < minimumDate) return minimumDate;
  if (maximumDate && value > maximumDate) return maximumDate;
  return value;
}

/** Apple's wheels take 12 or 24 hours from the locale, so the app's own time format setting picks it. */
export function timeWheelsLocale(hour24: boolean): string {
  return hour24 ? 'en_GB' : 'en_US';
}
