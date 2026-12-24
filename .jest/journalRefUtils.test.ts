import type { BehaviorEntry } from '../src/types/behavior';
import type { Person } from '../src/types/person';
import type { TaskEntry } from '../src/types/task';
import {
  buildJournalRefs,
  canCreateFromQuery,
  describeTaskDay,
  findOpenTaskForLine,
  getJournalPickerItems,
} from '../src/utils/journal-ref-utils';

const TODAY = '2026-12-24';
const task = (id: string, title: string, extra: Partial<TaskEntry> = {}): TaskEntry => ({
  id,
  title,
  scheduledDate: TODAY,
  stars: 1,
  completedDates: [],
  createdAt: 1,
  ...extra,
});
const targets = {
  tasks: [
    task('t1', 'Buy rice and eggs'),
    task('t2', 'Send form', { scheduledDate: '2026-12-25' }),
    task('t3', 'Old one', { completedDates: ['2026-12-20'] }),
  ],
  behaviors: [
    { id: 'b1', name: 'Running', icon: '🏃', logs: [], lastTimestamp: 5 },
    { id: 'b2', name: 'Secret', icon: '🙈', logs: [], lastTimestamp: 9, private: true },
    { id: 'b3', name: 'Archived', logs: [], lastTimestamp: 9, archivedAt: 1 },
  ] as unknown as BehaviorEntry[],
  people: [
    { id: 'p1', name: 'Thảo', emoji: '👧', nicknames: 'Rosie' },
    { id: 'p2', name: 'An', emoji: '👩', nicknames: '' },
  ] as Person[],
};
const shown = { today: TODAY, hidePrivate: false };

describe('journal links to app items', () => {
  it('shows items as they are now, and deleted ones as gone', () => {
    const text = '[x](recupero://task/t3) [y](recupero://behavior/b1) [z](recupero://person/nope)';
    expect(buildJournalRefs(text, targets, shown)).toEqual({
      'task/t3': { label: 'Old one', icon: '✅', note: 'Today', done: true },
      'behavior/b1': { label: 'Running', icon: '🏃' },
      'person/nope': { label: '', icon: '', gone: true },
    });
  });

  it('says when a task is for', () => {
    expect(targets.tasks.map(item => describeTaskDay(item, TODAY))).toEqual(['Today', 'Tomorrow', 'Today']);
    expect(describeTaskDay(task('x', 'x', { scheduledDate: '2026-12-31' }), TODAY)).toBe('Dec 31');
    expect(describeTaskDay(task('x', 'x', { list: 'someday' }), TODAY)).toBe('Later');
  });

  it('finds by name without accents and by nickname, never archived, done or hidden items', () => {
    const labels = (query: string, hidePrivate = false) =>
      getJournalPickerItems(query, targets, { today: TODAY, hidePrivate }).map(item => item.label);
    expect(labels('tha')).toEqual(['Thảo']);
    expect(labels('ros')).toEqual(['Thảo']);
    expect(labels('an')).toEqual(['An', 'Buy rice and eggs']);
    expect(labels('old')).toEqual([]);
    expect(labels('arch')).toEqual([]);
    expect(labels('secret')).toEqual(['Secret']);
    expect(labels('secret', true)).toEqual([]);
    expect(labels('')).toEqual(['Thảo', 'An', 'Buy rice and eggs', 'Send form', 'Secret', 'Running']);
  });

  it('offers to create only a new name', () => {
    const items = getJournalPickerItems('an', targets, shown);
    expect(canCreateFromQuery('An ', items)).toBe(false);
    expect(canCreateFromQuery('Anna', items)).toBe(true);
    expect(canCreateFromQuery(' ', items)).toBe(false);
  });

  it('matches a checkbox line to an open task only', () => {
    expect(findOpenTaskForLine('buy rice', targets.tasks)?.id).toBe('t1');
    expect(findOpenTaskForLine('old one', targets.tasks)).toBeUndefined();
  });
});
