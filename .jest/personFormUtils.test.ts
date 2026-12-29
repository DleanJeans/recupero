import { getPhoneChoices } from '../src/utils/phone-utils';
import { formatPreferences, parsePreferences } from '../src/utils/preference-utils';

describe('preference rows', () => {
  it('shows text typed before rows as note rows and keeps it', () => {
    const old = 'likes pho\nAllergic to peanuts';
    expect(parsePreferences(old)).toEqual([
      { tag: 'Note', text: 'likes pho' },
      { tag: 'Note', text: 'Allergic to peanuts' },
    ]);
    expect(formatPreferences(parsePreferences(old))).toBe(old);
  });

  it('writes the label in front and leaves empty rows out', () => {
    const text = formatPreferences([
      { tag: 'Like', text: ' iced coffee ' },
      { tag: 'Gift', text: '' },
      { tag: 'Note', text: 'calls on Sundays' },
    ]);
    expect(text).toBe('Like: iced coffee\ncalls on Sundays');
    expect(parsePreferences(text)[0]).toEqual({ tag: 'Like', text: 'iced coffee' });
  });
});

describe('contact numbers', () => {
  it('drops blanks and repeats', () => {
    expect(getPhoneChoices(['0912 345 678', '', '0912345678', ' +84 90 000 ', '  '])).toEqual([
      '0912 345 678',
      '+84 90 000',
    ]);
  });
});
