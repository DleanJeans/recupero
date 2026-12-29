import type { Person } from '../src/types/person';
import {
  formatBirthday,
  formatBirthdayInput,
  formatBirthdayTyping,
  getContactTone,
  getDateLocale,
  getDaysSince,
  getDaysUntilBirthday,
  getNudgeDays,
  matchPersonBySender,
  parseBirthday,
  parseBirthdayInput,
  planChatContacts,
  toBirthday,
} from '../src/utils/people-utils';

const person = (over: Partial<Person>): Person => ({
  id: 'p',
  name: 'Alex',
  emoji: '🧑',
  nicknames: '',
  phone: '',
  birthday: '',
  address: '',
  preferences: '',
  nudgeDays: 7,
  createdAt: 0,
  ...over,
});

describe('people utils', () => {
  it('parses birthdays', () => {
    expect(parseBirthday('05-14')).toEqual({ year: undefined, month: 5, day: 14 });
    expect(parseBirthday('1990-05-14')).toEqual({ year: 1990, month: 5, day: 14 });
    expect(parseBirthday('13-40')).toBeUndefined();
    expect(parseBirthday('02-31')).toBeUndefined();
    expect(parseBirthday('abc')).toBeUndefined();
    expect(formatBirthday('1990-05-14')).toBe('14 May 1990');
    expect(toBirthday(new Date(1990, 4, 4))).toBe('1990-05-04');
  });

  it('counts days until the next birthday', () => {
    const now = new Date(2026, 10, 21, 12).getTime();
    expect(getDaysUntilBirthday('11-21', now)).toBe(0);
    expect(getDaysUntilBirthday('11-25', now)).toBe(4);
    expect(getDaysUntilBirthday('11-20', now)).toBe(364);
  });

  it('counts calendar days since contact', () => {
    const now = new Date(2026, 10, 21, 1).getTime();
    expect(getDaysSince(new Date(2026, 10, 20, 23).getTime(), now)).toBe(1);
    expect(getDaysSince(now, now)).toBe(0);
  });

  it('colours by nudge days', () => {
    expect(getContactTone(undefined, 7)).toBe('never');
    expect(getContactTone(0, 7)).toBe('fresh');
    expect(getContactTone(2, 7)).toBe('ok');
    expect(getContactTone(4, 7)).toBe('due');
    expect(getContactTone(7, 7)).toBe('overdue');
  });

  it('matches senders by name, nickname and phone', () => {
    const people = [
      person({ id: 'a', name: 'Alex', nicknames: 'Lex, Alexander' }),
      person({ id: 'b', name: 'Ben', phone: '+84 912 345 678' }),
    ];
    expect(matchPersonBySender('lex', people)?.id).toBe('a');
    expect(matchPersonBySender('Ben', people)?.id).toBe('b');
    expect(matchPersonBySender('+84912345678', people)?.id).toBe('b');
    expect(matchPersonBySender('Carl', people)).toBeUndefined();
  });

  it('plans one message contact per chat session', () => {
    const people = [person({ id: 'a', name: 'Alex', nicknames: 'Lex' })];
    const min = 60_000;
    const event = (t: number, title = 'Lex') => ({ timestamp: t, packageName: 'com.whatsapp', title });
    const plan = planChatContacts(
      [event(10 * min), event(15 * min), event(60 * min), event(70 * min, 'Stranger'), event(1 * min)],
      people,
      5 * min,
      [],
    );
    expect(plan).toEqual([
      { personId: 'a', ts: 10 * min },
      { personId: 'a', ts: 60 * min },
    ]);
  });

  it('reads and writes birthdays in the locale order', () => {
    const dmy = { order: ['day', 'month', 'year'] as ('day' | 'month' | 'year')[], separator: '/' };
    const mdy = { order: ['month', 'day', 'year'] as ('day' | 'month' | 'year')[], separator: '/' };
    const ymd = { order: ['year', 'month', 'day'] as ('day' | 'month' | 'year')[], separator: '-' };
    expect(parseBirthdayInput('14/5/1990', dmy)).toBe('1990-05-14');
    expect(parseBirthdayInput('5/14/1990', mdy)).toBe('1990-05-14');
    expect(parseBirthdayInput('1990-05-14', ymd)).toBe('1990-05-14');
    expect(parseBirthdayInput('14/05', dmy)).toBe('05-14');
    expect(parseBirthdayInput('05/14', mdy)).toBe('05-14');
    expect(parseBirthdayInput('31/02/1990', dmy)).toBeUndefined();
    expect(parseBirthdayInput('14/05/90', dmy)).toBeUndefined();
    expect(parseBirthdayInput('', dmy)).toBe('');
    expect(formatBirthdayInput('1990-05-14', dmy)).toBe('14/05/1990');
    expect(formatBirthdayInput('1990-05-14', mdy)).toBe('05/14/1990');
    expect(formatBirthdayInput('05-14', dmy)).toBe('14/05');
  });
});

describe('getNudgeDays', () => {
  it('takes 1 to 365 days, rounded', () => {
    expect(getNudgeDays('1')).toBe(1);
    expect(getNudgeDays('14.4')).toBe(14);
    expect(getNudgeDays('365')).toBe(365);
  });

  it('rejects anything else', () => {
    for (const text of ['', '0', '366', '-3', 'soon']) expect(getNudgeDays(text)).toBeUndefined();
  });

  it('adds the separator while a birthday is typed', () => {
    const dayFirst = { order: ['day', 'month', 'year'] as const, separator: '/' };
    const locale = { ...dayFirst, order: [...dayFirst.order] };
    const type = (keys: string) => [...keys].reduce((text, key) => formatBirthdayTyping(text + key, locale), '');
    expect(type('14')).toBe('14');
    expect(type('140')).toBe('14/0');
    expect(type('1405')).toBe('14/05');
    expect(type('14051990')).toBe('14/05/1990');
    expect(type('140519909')).toBe('14/05/1990');
    expect(type('14/05/1990')).toBe('14/05/1990');
    expect(type('1/5')).toBe('1/5');
    expect(type('May')).toBe('');
    expect(formatBirthdayTyping('14/', locale)).toBe('14/');
    expect(parseBirthdayInput(type('1405'), locale)).toBe('05-14');
  });

  it('types a year-first birthday with or without the year', () => {
    const locale = { order: ['year', 'month', 'day'] as ('year' | 'month' | 'day')[], separator: '-' };
    expect(formatBirthdayTyping('19900514', locale)).toBe('1990-05-14');
    expect(formatBirthdayTyping('0514', locale)).toBe('05-14');
  });
});

describe('the date format picked in Settings', () => {
  const written = (format: 'dmy' | 'mdy' | 'ymd', birthday: string) =>
    formatBirthdayInput(birthday, getDateLocale(format));

  it('writes a birthday in that order, with or without a year', () => {
    expect(written('dmy', '1990-05-14')).toBe('14/05/1990');
    expect(written('mdy', '1990-05-14')).toBe('05/14/1990');
    expect(written('ymd', '1990-05-14')).toBe('1990-05-14');
    expect(written('ymd', '05-14')).toBe('05-14');
  });

  it('reads typed text back in the same order', () => {
    for (const format of ['dmy', 'mdy', 'ymd'] as const) {
      const locale = getDateLocale(format);
      for (const birthday of ['1990-05-14', '05-14']) {
        expect(parseBirthdayInput(written(format, birthday), locale)).toBe(birthday);
      }
    }
  });

  it("follows the device's order until one is picked", () => {
    expect(getDateLocale()).toEqual(getDateLocale('auto'));
  });
});
