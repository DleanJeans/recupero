import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform } from 'react-native';
import { Colors } from '../utils/colors';
import { isTime24Hour } from '../utils/time-utils';
import {
  fromWebInputValue,
  fromWebTimeParts,
  toWebTimeParts,
  toWebInputValue,
  type WebPickerMode,
  webInputType,
  webPickerTitle,
} from '../utils/web-date-time-dialog-utils';

type OpenParams = Parameters<typeof DateTimePickerAndroid.open>[0];

let closeCurrent: (() => void) | undefined;

/**
 * The community picker's DateTimePickerAndroid.open only logs a warning on the web, so tapping a time or date
 * did nothing. On the web it opens a small dialog with the browser's own date or time input instead, and calls
 * onChange like the Android dialog does ("set" with the picked date, or "dismissed"). Imported once from App.tsx.
 */
function openWebPicker(params: OpenParams) {
  closeCurrent?.();
  const mode = params.mode as WebPickerMode | undefined;
  const base = params.value instanceof Date ? params.value : new Date(params.value);

  const overlay = document.createElement('div');
  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '100000',
    background: 'rgba(0,0,0,0.6)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: 'GoogleSans-Regular, system-ui, sans-serif',
  });
  const card = document.createElement('div');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  Object.assign(card.style, {
    background: Colors.bg.card,
    border: `1px solid ${Colors.border.default}`,
    borderRadius: '14px',
    padding: '18px 20px 14px',
    minWidth: '260px',
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
    boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
  });
  const title = document.createElement('div');
  title.textContent = webPickerTitle(mode);
  Object.assign(title.style, { color: Colors.text.secondary, fontSize: '14px', fontWeight: '600' });
  card.setAttribute('aria-label', title.textContent);

  const fieldStyle = {
    background: Colors.bg.input,
    color: Colors.text.primary,
    border: 'none',
    borderRadius: '8px',
    padding: '10px 12px',
    fontSize: '22px',
    fontWeight: '700',
    fontFamily: 'GoogleSans-Bold, system-ui, sans-serif',
    colorScheme: 'dark',
    fontVariantNumeric: 'tabular-nums',
  };
  const isDate = webInputType(mode) === 'date';
  const hour12 = !isTime24Hour();
  const parts = toWebTimeParts(base, hour12);
  let readTime: () => Date | undefined = () => undefined;

  // The browser's time input follows the browser locale, so the time is picked with selects that follow
  // the app's 12 or 24 hour setting (AM/PM only in 12 hour mode).
  let input: HTMLElement;
  let focusTarget: HTMLElement;
  const dateInput = document.createElement('input');
  if (isDate) {
    dateInput.type = 'date';
    dateInput.value = toWebInputValue('date', base);
    if (params.minimumDate) dateInput.min = toWebInputValue('date', params.minimumDate);
    if (params.maximumDate) dateInput.max = toWebInputValue('date', params.maximumDate);
    Object.assign(dateInput.style, fieldStyle);
    input = dateInput;
    focusTarget = dateInput;
    readTime = () => fromWebInputValue('date', base, dateInput.value);
  } else {
    const makeSelect = (values: [string, number | string][], selected: number | string) => {
      const select = document.createElement('select');
      for (const [label, value] of values) {
        const option = document.createElement('option');
        option.textContent = label;
        option.value = String(value);
        select.append(option);
      }
      select.value = String(selected);
      Object.assign(select.style, fieldStyle);
      return select;
    };
    const hours = hour12 ? Array.from({ length: 12 }, (_, i) => i + 1) : Array.from({ length: 24 }, (_, i) => i);
    const hourSelect = makeSelect(
      hours.map(h => [String(h).padStart(2, '0'), h]),
      parts.hour,
    );
    const minuteSelect = makeSelect(
      Array.from({ length: 60 }, (_, i) => [String(i).padStart(2, '0'), i] as [string, number]),
      parts.minute,
    );
    const periodSelect = hour12
      ? makeSelect(
          [
            ['AM', 'AM'],
            ['PM', 'PM'],
          ],
          parts.period ?? 'AM',
        )
      : undefined;
    const row = document.createElement('div');
    Object.assign(row.style, { display: 'flex', alignItems: 'center', gap: '6px' });
    const colon = document.createElement('span');
    colon.textContent = ':';
    Object.assign(colon.style, { color: Colors.text.primary, fontSize: '22px', fontWeight: '700' });
    row.append(hourSelect, colon, minuteSelect);
    if (periodSelect) row.append(periodSelect);
    input = row;
    focusTarget = hourSelect;
    readTime = () =>
      fromWebTimeParts(
        base,
        {
          hour: Number(hourSelect.value),
          minute: Number(minuteSelect.value),
          period: periodSelect?.value as 'AM' | 'PM' | undefined,
        },
        hour12,
      );
  }

  const buttons = document.createElement('div');
  Object.assign(buttons.style, { display: 'flex', justifyContent: 'flex-end', gap: '8px' });
  const makeButton = (label: string, primary: boolean) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    Object.assign(button.style, {
      background: primary ? Colors.status.info : 'transparent',
      color: primary ? Colors.text.primary : Colors.text.light,
      border: 'none',
      borderRadius: '8px',
      padding: '8px 16px',
      fontSize: '14px',
      fontWeight: '700',
      cursor: 'pointer',
      fontFamily: 'inherit',
    });
    return button;
  };
  const cancel = makeButton('Cancel', false);
  const ok = makeButton('OK', true);
  buttons.append(cancel, ok);
  card.append(title, input, buttons);
  overlay.append(card);

  let done = false;
  const finish = (picked: Date | undefined) => {
    if (done) return;
    done = true;
    closeCurrent = undefined;
    document.removeEventListener('keydown', onKey, true);
    overlay.remove();
    // The event only needs its type here; callers read the picked date.
    const event = { type: picked ? 'set' : 'dismissed', nativeEvent: { timestamp: picked?.getTime() } } as never;
    params.onChange?.(event, picked);
  };
  const confirm = () => {
    const picked = readTime();
    if (!picked) {
      focusTarget.focus();
      return;
    }
    finish(picked);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      finish(undefined);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      confirm();
    }
  };
  cancel.addEventListener('click', () => finish(undefined));
  ok.addEventListener('click', confirm);
  overlay.addEventListener('mousedown', e => {
    if (e.target === overlay) finish(undefined);
  });
  document.addEventListener('keydown', onKey, true);
  closeCurrent = () => finish(undefined);

  document.body.append(overlay);
  focusTarget.focus();
  // Chrome and Edge pop the browser's own clock or calendar right away; others let you type or click it.
  try {
    if (isDate) (dateInput as HTMLInputElement & { showPicker?: () => void }).showPicker?.();
  } catch {
    // No user gesture (e.g. the time step after a date step): the input is still there to use.
  }
}

if (Platform.OS === 'web' && typeof document !== 'undefined') {
  // The web build's DateTimePickerAndroid is a plain object of warn stubs, typed read-only
  const picker = DateTimePickerAndroid as {
    -readonly [K in keyof typeof DateTimePickerAndroid]: (typeof DateTimePickerAndroid)[K];
  };
  picker.open = openWebPicker;
  picker.dismiss = () => {
    closeCurrent?.();
    return Promise.resolve(true);
  };
}
