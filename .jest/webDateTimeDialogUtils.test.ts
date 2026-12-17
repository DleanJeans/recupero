import {
  fromWebInputValue,
  fromWebTimeParts,
  toWebTimeParts,
  toWebInputValue,
  webInputType,
  webPickerTitle,
} from '../src/utils/web-date-time-dialog-utils';

describe('web date/time dialog', () => {
  const base = new Date(2026, 11, 12, 7, 5, 30);

  it('uses a time input unless the mode is date', () => {
    expect(webInputType('time')).toBe('time');
    expect(webInputType(undefined)).toBe('time');
    expect(webInputType('date')).toBe('date');
    expect(webPickerTitle('date')).toBe('Pick a date');
    expect(webPickerTitle('time')).toBe('Pick a time');
  });

  it('fills the input with the local time or day', () => {
    expect(toWebInputValue('time', base)).toBe('07:05');
    expect(toWebInputValue('date', base)).toBe('2026-12-12');
  });

  it('a picked time keeps the day', () => {
    expect(fromWebInputValue('time', base, '21:40')).toEqual(new Date(2026, 11, 12, 21, 40, 0, 0));
  });

  it('a picked day keeps the clock time', () => {
    expect(fromWebInputValue('date', base, '2026-11-03')).toEqual(new Date(2026, 10, 3, 7, 5, 30));
  });

  it('ignores empty or broken values', () => {
    expect(fromWebInputValue('time', base, '')).toBeUndefined();
    expect(fromWebInputValue('time', base, '25:00')).toBeUndefined();
    expect(fromWebInputValue('date', base, '2026-11')).toBeUndefined();
  });

  it('does not change the date it was given', () => {
    fromWebInputValue('time', base, '01:00');
    expect(base.getHours()).toBe(7);
  });

  it('splits a time into 12 or 24 hour parts', () => {
    const evening = new Date(2026, 11, 12, 19, 51);
    expect(toWebTimeParts(evening, false)).toEqual({ hour: 19, minute: 51 });
    expect(toWebTimeParts(evening, true)).toEqual({ hour: 7, minute: 51, period: 'PM' });
    expect(toWebTimeParts(new Date(2026, 11, 12, 0, 5), true)).toEqual({ hour: 12, minute: 5, period: 'AM' });
    expect(toWebTimeParts(new Date(2026, 11, 12, 12, 0), true)).toEqual({ hour: 12, minute: 0, period: 'PM' });
  });

  it('builds a time from 12 or 24 hour parts', () => {
    const at = (h: number, m: number) => new Date(2026, 11, 12, h, m, 0, 0);
    expect(fromWebTimeParts(base, { hour: 7, minute: 51, period: 'PM' }, true)).toEqual(at(19, 51));
    expect(fromWebTimeParts(base, { hour: 12, minute: 0, period: 'AM' }, true)).toEqual(at(0, 0));
    expect(fromWebTimeParts(base, { hour: 12, minute: 30, period: 'PM' }, true)).toEqual(at(12, 30));
    expect(fromWebTimeParts(base, { hour: 19, minute: 51 }, false)).toEqual(at(19, 51));
    expect(fromWebTimeParts(base, { hour: 13, minute: 0, period: 'AM' }, true)).toBeUndefined();
    expect(fromWebTimeParts(base, { hour: 24, minute: 0 }, false)).toBeUndefined();
  });
});
