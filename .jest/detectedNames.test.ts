import type { Person } from '../src/types/person';
import type { SeenName } from '../src/types/seen-name';
import { buildDetectedNames } from '../src/utils/detected-name-utils';

const people = [
  { id: 'a', name: 'Alex', nicknames: '', phone: '', socials: [{ app: 'instagram', name: 'alex.s' }] },
] as Person[];
const seen = (app: SeenName['app'], name: string, at: number): SeenName => ({ app, name, at, source: 'screen' });

describe('detected names', () => {
  it('lists each name once with its apps, latest first, and finds who it is', () => {
    const rows = buildDetectedNames(
      [seen('whatsapp', 'Kim', 1), seen('instagram', 'alex.s', 5), seen('zalo', 'kim', 9)],
      [],
      people,
    );
    expect(rows.map(row => [row.name, row.apps, row.person?.id])).toEqual([
      ['kim', ['zalo', 'whatsapp'], undefined],
      ['alex.s', ['instagram'], 'a'],
    ]);
  });

  it('uses matches made by hand and leaves out ignored names', () => {
    const rows = buildDetectedNames(
      [seen('messenger', 'Lexi', 2), seen('messenger', 'Shop', 1)],
      [
        { id: 'chat:lexi', kind: 'chat', key: 'lexi', name: 'Lexi', target: { type: 'person', personId: 'a' } },
        { id: 'chat:shop', kind: 'chat', key: 'shop', name: 'Shop', target: { type: 'ignored' } },
      ],
      people,
    );
    expect(rows.map(row => [row.name, row.person?.id])).toEqual([['Lexi', 'a']]);
  });
});
