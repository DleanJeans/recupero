// @ts-nocheck - uses node fs/path, whose typings are present in CI but not in every setup
const fs = require('fs');
const path = require('path');

const { openAndroid } = vi.hoisted(() => ({ openAndroid: vi.fn() }));
vi.mock('@react-native-community/datetimepicker', () => ({ DateTimePickerAndroid: { open: openAndroid } }));
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: vi.fn(async () => null), setItem: vi.fn(async () => {}), removeItem: vi.fn(async () => {}) },
}));

import { useDateTimePickerStore } from '../src/store/date-time-picker-store';
import {
  cancelDateTimePicker,
  clampPickerValue,
  confirmDateTimePicker,
  mergePicked,
  openDateTimePicker,
  timeWheelsLocale,
} from '../src/utils/date-time-picker';
import { pickTaskDate, pickTaskTime } from '../src/utils/task-date-pick';

const current = () => useDateTimePickerStore.getState().request;

beforeEach(() => {
  openAndroid.mockClear();
  useDateTimePickerStore.setState({ request: undefined });
});
afterEach(() => vi.unstubAllEnvs());

describe('openDateTimePicker on iPhone', () => {
  beforeEach(() => vi.stubEnv('EXPO_OS', 'ios'));

  it('opens the sheet and returns the picked time on Done', () => {
    const onPick = vi.fn();
    pickTaskTime('07:30', onPick, 'Start');
    expect(openAndroid).not.toHaveBeenCalled();
    expect(current()).toMatchObject({ mode: 'time', title: 'Start' });
    confirmDateTimePicker(current(), new Date(2026, 11, 30, 9, 5));
    expect(onPick).toHaveBeenCalledExactlyOnceWith('09:05');
    expect(current()).toBeUndefined();
  });

  it('returns nothing on Cancel', () => {
    const onPick = vi.fn();
    pickTaskDate('2026-12-30', onPick);
    cancelDateTimePicker(current());
    expect(onPick).not.toHaveBeenCalled();
    expect(current()).toBeUndefined();
  });

  it('goes from the date to the time without closing in between', () => {
    const picked = [];
    pickTaskDate('2026-12-30', date => pickTaskTime(undefined, time => picked.push(date, time)), {
      title: 'Deadline',
      hasNextStep: true,
    });
    expect(current()).toMatchObject({ mode: 'date', title: 'Deadline', hasNextStep: true });
    confirmDateTimePicker(current(), new Date(2027, 0, 2, 12));
    expect(current()).toMatchObject({ mode: 'time' });
    confirmDateTimePicker(current(), new Date(2027, 0, 2, 18, 15));
    expect(picked).toEqual(['2027-01-02', '18:15']);
  });

  it('ignores a second tap on Done', () => {
    const onPick = vi.fn();
    pickTaskDate('2026-12-30', onPick);
    const request = current();
    confirmDateTimePicker(request, new Date(2026, 11, 31));
    confirmDateTimePicker(request, new Date(2026, 11, 31));
    expect(onPick).toHaveBeenCalledTimes(1);
  });
});

describe('openDateTimePicker on Android and web', () => {
  it('opens the system dialog and only returns a set date', () => {
    vi.stubEnv('EXPO_OS', 'android');
    const onPick = vi.fn();
    openDateTimePicker({ mode: 'date', title: 'Date', value: new Date(2026, 11, 30), onPick });
    expect(current()).toBeUndefined();
    const params = openAndroid.mock.calls[0][0];
    expect(params).not.toHaveProperty('title');
    params.onChange({ type: 'dismissed' }, new Date(2026, 11, 30));
    expect(onPick).not.toHaveBeenCalled();
    params.onChange({ type: 'set' }, new Date(2026, 11, 31));
    expect(onPick).toHaveBeenCalledExactlyOnceWith(new Date(2026, 11, 31));
  });
});

describe('picker values', () => {
  it('keeps the other half of the date', () => {
    const base = new Date(2026, 11, 30, 7, 30);
    expect(mergePicked('date', base, new Date(2027, 0, 31, 23, 59))).toEqual(new Date(2027, 0, 31, 7, 30));
    expect(mergePicked('time', base, new Date(2000, 0, 1, 18, 5, 40))).toEqual(new Date(2026, 11, 30, 18, 5));
  });

  it('starts inside the allowed range', () => {
    const minimumDate = new Date(1900, 0, 1);
    const maximumDate = new Date(2026, 11, 30);
    const at = value => clampPickerValue({ mode: 'date', title: '', value, minimumDate, maximumDate, onPick() {} });
    expect(at(new Date(2030, 0, 1))).toBe(maximumDate);
    expect(at(new Date(1800, 0, 1))).toBe(minimumDate);
    expect(at(new Date(1998, 3, 12))).toEqual(new Date(1998, 3, 12));
  });

  it('picks 12 or 24 hour wheels from the locale', () => {
    const usesHour12 = locale =>
      new Intl.DateTimeFormat(locale.replace('_', '-'), { hour: 'numeric' }).resolvedOptions().hour12;
    expect(usesHour12(timeWheelsLocale(true))).toBe(false);
    expect(usesHour12(timeWheelsLocale(false))).toBe(true);
  });
});

/** DateTimePickerAndroid.open does nothing on iPhone, which left dead time and date boxes (REC-122). */
it('every file that opens the Android dialog itself also draws an iPhone picker', () => {
  const src = path.join(__dirname, '..', 'src');
  const offenders = fs
    .readdirSync(src, { recursive: true })
    .map(file => file.split(path.sep).join('/'))
    .filter(file => /\.tsx?$/.test(file))
    .filter(file => !['utils/date-time-picker.ts', 'web/date-time-picker-shim.ts'].includes(file))
    .filter(file => {
      const code = fs.readFileSync(path.join(src, file), 'utf8');
      return code.includes('DateTimePickerAndroid.open(') && !code.includes('<DateTimePicker');
    });
  expect(offenders).toEqual([]);
});
