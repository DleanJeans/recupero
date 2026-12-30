import type { Person } from '../src/types/person';
import { matchPersonBySender } from '../src/utils/people-utils';
import {
  cleanNotificationTitle,
  getNameChoices,
  getNumberFor,
  mergeSeenNames,
  mergeSeenNumbers,
} from '../src/utils/seen-name-utils';
import { fromSocialRows, toSocialRows } from '../src/utils/social-name-utils';

const person = (id: string, name: string, extra: Partial<Person> = {}) =>
  ({ id, name, nicknames: '', phone: '', ...extra }) as Person;

describe('social rows', () => {
  it('shows old nicknames as rows and keeps them as text', () => {
    const rows = toSocialRows({ nicknames: 'Lex, Alexander', socials: [{ app: 'instagram', name: 'alex.s' }] });
    expect(rows.map(row => row.app)).toEqual(['nickname', 'nickname', 'instagram']);
    expect(fromSocialRows([...rows, { app: 'zalo', name: '  ' }])).toEqual({
      nicknames: 'Lex, Alexander',
      socials: [{ app: 'instagram', name: 'alex.s' }],
    });
  });

  it('matches a chat sender by a social name', () => {
    const people = [person('a', 'Alex', { socials: [{ app: 'whatsapp', name: 'Alex S.' }] })];
    expect(matchPersonBySender('alex s.', people)?.id).toBe('a');
  });
});

describe('saved chat names', () => {
  it('drops the unread count from a notification title', () => {
    expect(cleanNotificationTitle('Sam (3 messages)')).toBe('Sam');
    expect(cleanNotificationTitle('Book club (2 messages): Sam')).toBe('Book club');
    expect(cleanNotificationTitle('Sam (work)')).toBe('Sam (work)');
  });

  it('keeps one entry per app and name, and skips groups and app notices', () => {
    const names = mergeSeenNames(
      [],
      [
        { timestamp: 10, packageName: 'com.whatsapp', name: 'Sam' },
        { timestamp: 11, packageName: 'com.whatsapp', name: 'Family', group: true },
      ],
      [
        { timestamp: 20, packageName: 'com.whatsapp', title: 'sam (2 messages)' },
        { timestamp: 30, packageName: 'com.instagram.android', title: 'Instagram' },
        { timestamp: 40, packageName: 'com.zing.zalo', title: 'Robin' },
      ],
    );
    expect(names.map(item => [item.app, item.name])).toEqual([
      ['zalo', 'Robin'],
      ['whatsapp', 'sam'],
    ]);
    expect(mergeSeenNames(names, [], [])).toBe(names);
  });

  it("does not offer another person's name", () => {
    const seen = mergeSeenNames(
      [],
      [
        { timestamp: 1, packageName: 'com.whatsapp', name: 'Sam' },
        { timestamp: 2, packageName: 'com.whatsapp', name: 'Robin' },
      ],
      [],
    );
    const people = [person('a', 'Sam'), person('b', 'Alex')];
    expect(getNameChoices(seen, 'whatsapp', people, 'b').map(item => item.name)).toEqual(['Robin']);
    expect(getNameChoices(seen, 'whatsapp', people, 'a')).toHaveLength(2);
  });

  it('finds the number of a WhatsApp name', () => {
    const numbers = mergeSeenNumbers([], [{ name: 'Sam', phone: '+84 900 000 222', at: 1 }]);
    expect(getNumberFor('sam', numbers)).toBe('+84 900 000 222');
    expect(getNumberFor('+84 900 000 333', numbers)).toBe('+84 900 000 333');
    expect(getNumberFor('Robin', numbers)).toBeUndefined();
  });
});
