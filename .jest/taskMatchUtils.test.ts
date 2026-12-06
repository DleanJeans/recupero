import type { LogEntry } from '../src/types/behavior';
import type { TaskEntry } from '../src/types/task';
import {
  findTaskForNotes,
  groupLogsByTaskMatch,
  normalizeTaskText,
  notesEqualTaskTitle,
  orderTasksForLog,
} from '../src/utils/task-match-utils';

const task = (id: string, title: string, extra: Partial<TaskEntry> = {}): TaskEntry =>
  ({ id, title, scheduledDate: '2026-12-01', stars: 1, completedDates: [], createdAt: 1, ...extra }) as TaskEntry;

const tasks = [task('a', 'Buy phone case'), task('b', 'Return running shoes'), task('c', 'Phở Lý Quốc Sư')];

describe('task matching', () => {
  it('normalizes accents and case', () => {
    expect(normalizeTaskText('  Phở  Đà!')).toBe('pho da');
  });
  it('finds exact and close matches', () => {
    expect(findTaskForNotes('buy  PHONE case', tasks)).toEqual({ task: tasks[0], quality: 'exact' });
    expect(findTaskForNotes('pho ly quoc su', tasks)?.quality).toBe('exact');
    expect(findTaskForNotes('return shoes', tasks)).toEqual({ task: tasks[1], quality: 'close' });
    expect(findTaskForNotes('something else', tasks)).toBeUndefined();
  });
  it('checks notes equal to the title', () => {
    expect(notesEqualTaskTitle('Buy phone case', 'buy phone case')).toBe(true);
    expect(notesEqualTaskTitle('Buy phone case today', 'buy phone case')).toBe(false);
  });
  it('orders the suggestion, then the behaviour tasks', () => {
    const list = [...tasks, task('d', 'Shampoo', { behaviorId: 'shop' })];
    const { tasks: ordered, suggestedId } = orderTasksForLog(list, 'shop', 'return shoes');
    expect(suggestedId).toBe('b');
    expect(ordered.map(t => t.id).slice(0, 2)).toEqual(['b', 'd']);
  });
  it('groups logs with notes and no task', () => {
    const logs: LogEntry[] = [
      { id: '1', timestamp: 3, metadata: { notes: 'Buy phone case' } },
      { id: '2', timestamp: 2, metadata: { notes: 'return shoes' } },
      { id: '3', timestamp: 1, metadata: { notes: 'cable?' } },
      { id: '4', timestamp: 4, metadata: { notes: 'Buy phone case', task: 'a' } },
      { id: '5', timestamp: 5 },
    ];
    const groups = groupLogsByTaskMatch(logs, 'task', tasks);
    expect(groups.exact.map(r => r.log.id)).toEqual(['1']);
    expect(groups.close.map(r => r.log.id)).toEqual(['2']);
    expect(groups.none.map(r => r.log.id)).toEqual(['3']);
  });
});
