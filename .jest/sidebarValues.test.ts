import type { Person, PersonContact } from '../src/types/person';
import { getSidebarTimer } from '../src/utils/sidebar-value-utils';
import {
  describeLastContact,
  getContactWaitPercent,
  getLatestPeopleMentions,
  getSocialSummary,
} from '../src/utils/social-utils';

const idle = { startTimestamp: undefined, stopTimestamp: undefined, pausedAt: undefined };

describe('getSidebarTimer', () => {
  it('shows nothing without a timer', () => {
    expect(getSidebarTimer({ ...idle, parked: [] })).toBeUndefined();
  });
  it('shows the open timer first, then a parked one that runs', () => {
    expect(getSidebarTimer({ ...idle, startTimestamp: 5, parked: [{ ...idle, startTimestamp: 9 }] })).toEqual({
      startedAt: 5,
    });
    expect(getSidebarTimer({ ...idle, pausedAt: 3, parked: [{ ...idle, startTimestamp: 9 }] })).toEqual({
      startedAt: 9,
    });
  });
  it('has no start time while paused', () => {
    expect(getSidebarTimer({ ...idle, startTimestamp: 1, pausedAt: 3, parked: [] })).toEqual({});
  });
});

const DAY = 86_400_000;
const now = new Date(2026, 11, 25, 12).getTime();
const person = (id: string): Person => ({
  id,
  name: id,
  emoji: '🧑',
  nicknames: '',
  phone: '',
  birthday: '',
  address: '',
  preferences: '',
  nudgeDays: 8,
  createdAt: 0,
});
const contact = (personId: string, daysAgo: number, kind: PersonContact['kind'] = 'call'): PersonContact => ({
  id: `${personId}-${daysAgo}`,
  personId,
  ts: now - daysAgo * DAY,
  kind,
  source: 'manual',
});

describe('social summary', () => {
  const people = ['Ann', 'Ben', 'Cy', 'Di'].map(person);
  const contacts = [
    contact('Ann', 12),
    contact('Ann', 20),
    contact('Ben', 0, 'message'),
    contact('Di', 2, 'in-person'),
  ];
  const summary = getSocialSummary(people, contacts, now);

  it('splits who to reach out to from who you are in touch with', () => {
    expect(summary.reachOut.map(status => status.person.id)).toEqual(['Cy', 'Ann']);
    expect(summary.inTouch.map(status => status.person.id)).toEqual(['Ben', 'Di']);
  });
  it('says how and when you were last in touch', () => {
    expect([...summary.reachOut, ...summary.inTouch].map(describeLastContact)).toEqual([
      'No contact yet',
      'Called 12 days ago',
      'Messaged today',
      'Met 2 days ago',
    ]);
  });
  it('fills the bar as the nudge days pass', () => {
    expect([...summary.reachOut, ...summary.inTouch].map(getContactWaitPercent)).toEqual([100, 100, 4, 25]);
  });
  it('lists the latest journal lines about anyone', () => {
    const page = (id: string, text: string) => ({ id, text, words: 1, writingMs: 0, startedAt: 0, updatedAt: 0 });
    const mentions = getLatestPeopleMentions(
      [page('2026-12-20', 'Met [Ann](recupero://person/Ann)'), page('2026-12-24', 'Saw [Di](recupero://person/Di)')],
      people,
      1,
    );
    expect(mentions.map(mention => [mention.person.id, mention.date])).toEqual([['Di', '2026-12-24']]);
  });
});
