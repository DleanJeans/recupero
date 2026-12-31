import type { Person } from '../src/types/person';
import type { SeenName } from '../src/types/seen-name';
import { assignSocialName, buildDetectedNames } from '../src/utils/detected-name-utils';
import { mergeSeenNames } from '../src/utils/seen-name-utils';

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

  it('moves an assigned name onto the person, once per app', () => {
    const two = [
      { id: 'a', name: 'Alex', nicknames: '', socials: [] },
      { id: 'b', name: 'Bo', nicknames: '', socials: [{ app: 'zalo', name: 'Kim' }] },
    ] as unknown as Person[];
    expect(assignSocialName(two, 'a', 'Kim', ['zalo', 'whatsapp']).map(person => person.socials)).toEqual([
      [
        { app: 'zalo', name: 'Kim' },
        { app: 'whatsapp', name: 'Kim' },
      ],
      [],
    ]);
    expect(assignSocialName(two, 'a', 'alex', ['zalo'])).toEqual([]);
  });
});

describe('Instagram notification titles', () => {
  const event = (title: string, packageName: string) => ({ title, packageName, timestamp: 5 });

  it('cuts your own username off the sender', () => {
    const names = mergeSeenNames([], [], [event('my.account: Sam Demo (2 messages)', 'com.instagram.android')]);
    expect(names.map(seen => seen.name)).toEqual(['Sam Demo']);
  });

  it('cleans names kept from before', () => {
    const kept = [{ app: 'instagram' as const, name: 'my.account: Sam Demo', at: 5, source: 'notification' as const }];
    expect(mergeSeenNames(kept, [], []).map(seen => seen.name)).toEqual(['Sam Demo']);
    const clean = [{ ...kept[0], name: 'Sam Demo' }];
    expect(mergeSeenNames(clean, [], [])).toBe(clean);
  });
});

describe('Messenger notices', () => {
  const notices = [
    'Your photo was sent',
    'Your photo is sending',
    'Messenger Audio Call',
    'Missed call',
    'Missed video call',
  ];

  it('are not listed as names, even ones kept from before', () => {
    const kept = [...notices, 'Mộc An'].map((name, at) => seen('messenger', name, at));
    expect(buildDetectedNames(kept, [], people).map(row => row.name)).toEqual(['Mộc An']);
    expect(mergeSeenNames(kept, [], []).map(item => item.name)).toEqual(['Mộc An']);
  });

  it('leaves names that only look a bit like one', () => {
    const names = ['Missy Calloway', 'Messenger Sam', 'Yourick Photo'].map((name, at) => seen('messenger', name, at));
    expect(buildDetectedNames(names, [], people)).toHaveLength(3);
  });
});
