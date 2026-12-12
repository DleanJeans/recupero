import {
  fromWebInputValue,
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
});
