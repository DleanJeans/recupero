import { openDateTimePicker } from './date-time-picker';
import { toDateString } from './date-utils';
import { startTimeToDate, toStartTime } from './task-schedule-utils';

interface TaskDatePickOptions {
  /** Heading of the iPhone sheet. */
  title?: string;
  /** onPick asks for a time next, so the iPhone sheet's button reads Next. */
  hasNextStep?: boolean;
}

/** Opens the date picker on a yyyy-MM-dd value and returns the picked yyyy-MM-dd through onPick. */
export function pickTaskDate(
  current: string | undefined,
  onPick: (date: string) => void,
  { title = 'Date', hasNextStep }: TaskDatePickOptions = {},
) {
  openDateTimePicker({
    mode: 'date',
    title,
    hasNextStep,
    value: current ? new Date(`${current}T12:00:00`) : new Date(),
    onPick: date => onPick(toDateString(date)),
  });
}

/** Opens the time picker on an "HH:mm" value and returns the picked "HH:mm" through onPick. */
export function pickTaskTime(current: string | undefined, onPick: (time: string) => void, title = 'Time') {
  openDateTimePicker({
    mode: 'time',
    title,
    value: startTimeToDate(current),
    onPick: date => onPick(toStartTime(date)),
  });
}
