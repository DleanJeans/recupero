import type { BehaviorEntry } from '../src/types/behavior';
import type { NameLink, NameMark, NameSession } from '../src/types/name-tracking';
import type { Person, PersonContact } from '../src/types/person';
import { DEVICE_ONLY_FIELDS, SYNCED_STORES } from '../src/utils/cloud-sync-records';
import {
  buildNameRows,
  buildNameSessions,
  buildNameTrackingConfig,
  getChatParts,
  getPersonChatMs,
  getProjectParts,
  mergeChatTimes,
  nameLinkId,
  planScreenContacts,
  resolveAutoSubMarks,
  resolveChat,
  toChatTimes,
  toSentSessions,
} from '../src/utils/name-tracking-utils';
import { OTHER_SUB_ID } from '../src/utils/sub-behavior-utils';

const MIN = 60_000;
const WA = 'com.whatsapp';
const CLAUDE = 'com.anthropic.claude';
const DUET = 'com.anthropic.aibo';

const mark = (min: number, name: string, packageName = WA, extra: Partial<NameMark> = {}): NameMark => ({
  timestamp: min * MIN,
  packageName,
  name,
  ...extra,
});
const app = (start: number, end: number, packageName = WA) => ({ packageName, start: start * MIN, end: end * MIN });
const session = (name: string, start: number, end: number, extra: Partial<NameSession> = {}): NameSession => ({
  packageName: WA,
  name,
  start: start * MIN,
  end: end * MIN,
  ...extra,
});
const person = (id: string, name: string, nicknames = '') => ({ id, name, nicknames, phone: '' }) as Person;
const link = (kind: 'chat' | 'project', name: string, target: NameLink['target']): NameLink => ({
  id: nameLinkId(kind, name),
  kind,
  key: name.toLowerCase(),
  name,
  target,
});
const people = [person('p1', 'Jordan Lee', 'Jo')];

const claude = {
  id: 'b1',
  name: 'Claude',
  logs: [],
  autoTrackApp: { packageName: CLAUDE, label: 'Claude', syncedUntil: 0 },
  subBehaviors: [
    { id: 's1', name: 'Recupero', xp: true },
    { id: 's2', name: 'Garden', xp: true },
  ],
} as unknown as BehaviorEntry;

describe('buildNameSessions', () => {
  const named = (sessions: NameSession[]) => sessions.map(s => [s.name, s.start / MIN, s.end / MIN]);

  it('splits app time by the chat on screen and leaves the chat list out', () => {
    const marks = [mark(10.01, ''), mark(11, 'Jo'), mark(14, ''), mark(15, 'Sam')];
    expect(named(buildNameSessions([app(10, 20)], marks))).toEqual([
      ['Jo', 11, 14],
      ['Sam', 15, 20],
    ]);
  });

  it('counts a chat opened from a notification from the start', () => {
    expect(named(buildNameSessions([app(10, 12)], [mark(10.02, 'Jo')]))).toEqual([['Jo', 10, 12]]);
  });

  it('carries a name over a short break, but not to a later visit nothing was read in', () => {
    const marks = [mark(10, 'Jo')];
    expect(named(buildNameSessions([app(10, 12), app(13, 14), app(40, 45)], marks))).toEqual([
      ['Jo', 10, 12],
      ['Jo', 13, 14],
    ]);
  });
});

describe('resolveChat', () => {
  it('matches people by name or nickname, and a match by hand wins', () => {
    expect(resolveChat('Jo', undefined, [], people)).toEqual({ type: 'person', personId: 'p1' });
    expect(resolveChat('Book club', true, [], people)).toEqual({ type: 'group' });
    expect(resolveChat('Pizza Corner', undefined, [], people)).toBeUndefined();
    const ignored = [link('chat', 'Jo', { type: 'ignored' })];
    expect(resolveChat('jo', undefined, ignored, people)).toEqual({ type: 'ignored' });
  });

  it('forgets a match with someone deleted', () => {
    const gone = [link('chat', 'Sam', { type: 'person', personId: 'p9' })];
    expect(resolveChat('Sam', undefined, gone, people)).toBeUndefined();
  });
});

describe('chat time that is kept', () => {
  it('holds only matched people and confirmed groups, so new names never sync', () => {
    const sessions = [
      session('Jo', 0, 5),
      session('Stranger', 5, 6),
      session('Book club', 6, 9, { group: true }),
      session('Chess', 9, 12),
    ];
    const times = toChatTimes(sessions, [link('chat', 'Chess', { type: 'group' })], people);
    expect(times.map(time => time.name)).toEqual(['Jo', 'Chess']);
  });

  it('keeps the read apps and ignored names on the phone', () => {
    expect(SYNCED_STORES['recupero-name-tracking']).toEqual(['links', 'chatTimes']);
    expect(DEVICE_ONLY_FIELDS['recupero-name-tracking']).toEqual(['apps', 'ignored', 'syncedUntil']);
  });

  it('grows a chat read twice instead of adding it again', () => {
    const first = toChatTimes([session('Jo', 0, 5)], [], people);
    const kept = mergeChatTimes([], first, 10);
    const again = mergeChatTimes(kept, toChatTimes([session('Jo', 3, 8)], [], people), 10);
    expect(again).toHaveLength(1);
    expect(again[0]).toMatchObject({ id: first[0].id, start: 0, end: 8 * MIN });
    expect(mergeChatTimes(again, first, 10)).toBe(again);
    expect(getPersonChatMs('p1', again, [], people, 6 * MIN, 60 * MIN)).toBe(2 * MIN);
  });
});

describe('planScreenContacts', () => {
  const contact = (min: number) => ({ personId: 'p1', kind: 'message', ts: min * MIN }) as PersonContact;

  it('logs one contact per sitting of a minute or more', () => {
    const sessions = [session('Jo', 0, 0.5), session('Jo', 10, 10.6), session('Jo', 100, 100.4)];
    expect(planScreenContacts(sessions, [], people, [], -1)).toEqual([{ personId: 'p1', ts: 10.6 * MIN }]);
  });

  it('skips groups, sittings already looked at, and ones with a message contact', () => {
    const sessions = [session('Jo', 100, 105)];
    expect(planScreenContacts(sessions, [], people, [contact(98)], 0)).toEqual([]);
    expect(planScreenContacts(sessions, [], people, [], 106 * MIN)).toEqual([]);
    expect(planScreenContacts([session('Jo', 100, 105, { group: true })], [], people, [], 0)).toEqual([]);
  });

  const sent = (min: number, name = 'Jo', group = false) =>
    toSentSessions([{ timestamp: min * MIN, packageName: WA, name, group }]);

  it('logs a quick message without the minute', () => {
    expect(planScreenContacts([session('Jo', 9.8, 10.1), ...sent(10)], [], people, [], 0)).toEqual([
      { personId: 'p1', ts: 10.1 * MIN },
    ]);
    // Just opening the chat still doesn't count
    expect(planScreenContacts([session('Jo', 9.8, 10.1)], [], people, [], 0)).toEqual([]);
  });

  it('counts messages in a row, and a longer stay after one, once', () => {
    const first = planScreenContacts([...sent(10), ...sent(12), session('Jo', 9.8, 12.1)], [], people, [], 0);
    expect(first).toEqual([{ personId: 'p1', ts: 12.1 * MIN }]);
    const later = [...sent(10), session('Jo', 9.8, 12.1), session('Jo', 20, 30), ...sent(25)];
    expect(planScreenContacts(later, [], people, [contact(12.1)], 13 * MIN)).toEqual([]);
  });

  it('counts a message to someone in the middle of another chat, and none to a group or a stranger', () => {
    const chats = [session('Jo', 0, 0.2), session('Sam', 0.2, 0.5), ...sent(0.4, 'Sam'), ...sent(0.45, 'Family', true)];
    expect(planScreenContacts(chats, [], people, [], -1)).toEqual([]);
    expect(planScreenContacts(sent(50, 'Jo', true), [], people, [], 0)).toEqual([]);
  });
});

describe('projects', () => {
  const rec = link('project', 'REC', { type: 'sub', subIds: ['s1'] });

  it('tells the phone which sub-behavior each name means', () => {
    const config = buildNameTrackingConfig({ claude: true }, [claude], [rec], true);
    expect(config.sends).toEqual([]);
    expect(config.packages).toEqual([CLAUDE]);
    expect(config.subs[CLAUDE]).toEqual({ recupero: 's1', garden: 's2', rec: 's1' });
    expect(config.other[CLAUDE]).toBe(OTHER_SUB_ID);
    expect(buildNameTrackingConfig({}, [claude], [rec], true)).toEqual({
      packages: [],
      subs: {},
      other: {},
      sends: [],
    });
  });

  it('asks the phone to notice sent messages only in chat apps, and only while they count', () => {
    const apps = { claude: true, messenger: true };
    expect(buildNameTrackingConfig(apps, [], [], true).sends).toEqual(['com.facebook.orca']);
    expect(buildNameTrackingConfig(apps, [], [], false).sends).toEqual([]);
  });

  it('moves earlier switches to a match made later, and leaves taps alone', () => {
    const names = [mark(1, 'REC', CLAUDE), mark(5, 'Other thing', CLAUDE)];
    const marks = [
      { timestamp: 1 * MIN, packageName: CLAUDE, subId: OTHER_SUB_ID, auto: true },
      { timestamp: 3 * MIN, packageName: CLAUDE, subId: 's2' },
      { timestamp: 5 * MIN, packageName: CLAUDE, subId: 's1', auto: true },
    ];
    expect(resolveAutoSubMarks(marks, names, [claude], [rec]).map(m => m.subId)).toEqual(['s1', 's2', OTHER_SUB_ID]);
    expect(resolveAutoSubMarks(marks, names, [claude], []).map(m => m.subId)).toEqual([
      OTHER_SUB_ID,
      's2',
      OTHER_SUB_ID,
    ]);
  });

  it('adds up both apps by sub-behavior name, Other last', () => {
    const log = (start: number, end: number, subId?: string) => ({
      id: `${start}`,
      timestamp: start * MIN,
      endTimestamp: end * MIN,
      subId,
    });
    const duet = {
      ...claude,
      id: 'b2',
      autoTrackApp: { ...claude.autoTrackApp, packageName: DUET },
      subBehaviors: [{ id: 'd1', name: 'recupero', xp: true }],
      logs: [log(20, 25, 'd1')],
    } as unknown as BehaviorEntry;
    const parts = getProjectParts(
      [{ ...claude, logs: [log(0, 12), log(12, 15, 's1')] }, duet],
      () => '#fff',
      0,
      60 * MIN,
    );
    expect(parts.map(part => [part.label, part.ms / MIN])).toEqual([
      ['Recupero', 8],
      ['Other', 12],
    ]);
  });

  it('gives two projects different colours', () => {
    const logs = [
      { id: '1', timestamp: 0, endTimestamp: 5 * MIN, subId: 's1' },
      { id: '2', timestamp: 5 * MIN, endTimestamp: 8 * MIN, subId: 's2' },
    ];
    const colors = getProjectParts([{ ...claude, logs } as BehaviorEntry], () => '#4ADE80', 0, 60 * MIN).map(
      p => p.color,
    );
    expect(new Set(colors).size).toBe(2);
  });
});

describe('rows and parts', () => {
  it('lists each name once with where it was seen, then matches not seen lately', () => {
    const sessions = [
      session('Jo', 0, 2),
      session('jo', 3, 4, { packageName: 'com.facebook.orca' }),
      session('REC', 0, 9, { packageName: DUET, code: true }),
    ];
    const links = [link('chat', 'Old friend', { type: 'group' })];
    expect(buildNameRows('chat', sessions, links).map(row => [row.name, row.seenIn, row.ms / MIN])).toEqual([
      ['Jo', 'Messenger, WhatsApp', 3],
      ['Old friend', '', 0],
    ]);
    expect(buildNameRows('project', sessions, links)[0].seenIn).toBe('Code in thread titles');
  });

  it('adds a person up over names, and puts new names together at the end', () => {
    const sessions = [session('Stranger', 0, 9), session('Jo', 9, 10), session('Jordan Lee', 10, 12)];
    expect(getChatParts(sessions, [], people, 0, 60 * MIN).map(part => [part.label, part.ms / MIN])).toEqual([
      ['Jordan Lee', 3],
      ['Not matched yet', 9],
    ]);
  });
});
