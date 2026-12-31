import { useMemo, useState } from 'react';
import { type DateFormat, useSettingsStore } from '../store/settings-store';
import {
  formatBirthdayInput,
  formatBirthdayTyping,
  getBirthdayPlaceholder,
  getDateLocale,
  parseBirthdayInput,
} from '../utils/people-utils';

export interface TypedDate {
  text: string;
  /** False while the text isn't a date (empty is fine). */
  valid: boolean;
  placeholder: string;
  type: (text: string) => void;
  /** Shows the stored date again, after one was picked. */
  reset: () => void;
}

/** A birthday or another profile date being typed in the date format from Settings. Stored whenever it reads as a date. */
export function useTypedDate(stored: string, onStore: (date: string) => void): TypedDate {
  const format = useSettingsStore(state => state.dateFormat);
  const locale = useMemo(() => getDateLocale(format), [format]);
  // Without it, or once the date format changes, the field shows the stored date
  const [typed, setTyped] = useState<{ text: string; format: DateFormat }>();
  const text = typed?.format === format ? typed.text : formatBirthdayInput(stored, locale);
  return {
    text,
    valid: parseBirthdayInput(text, locale) != null,
    placeholder: getBirthdayPlaceholder(locale),
    type: next => {
      const formatted = formatBirthdayTyping(next, locale);
      setTyped({ text: formatted, format });
      const date = parseBirthdayInput(formatted, locale);
      if (date != null) onStore(date);
    },
    reset: () => setTyped(undefined),
  };
}
