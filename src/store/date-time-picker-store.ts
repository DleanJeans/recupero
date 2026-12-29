import { create } from 'zustand';
import type { DateTimePickerOptions } from '../utils/date-time-picker';

interface DateTimePickerStore {
  /** What the iPhone picker sheet is asking for; undefined while it's closed. */
  request: DateTimePickerOptions | undefined;
  open: (request: DateTimePickerOptions) => void;
  close: () => void;
}

/** Drives the iPhone date and time sheet (src/components/date-time-picker-host.tsx). Android and web never use it. */
export const useDateTimePickerStore = create<DateTimePickerStore>()(set => ({
  request: undefined,
  open: request => set({ request }),
  close: () => set({ request: undefined }),
}));
