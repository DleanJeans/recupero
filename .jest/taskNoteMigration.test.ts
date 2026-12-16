import type { BehaviorEntry, Category } from '../src/types/behavior';
import type { TaskEntry } from '../src/types/task';
import {
  convertTaskNamedNotes,
  MIGRATION_TASK_FIELD_KEY,
  undoTaskNoteConversion,
  withTaskField,
} from '../src/utils/task-note-migration-utils';

const task = (id: string, title: string, extra: Partial<TaskEntry> = {}): TaskEntry =>
  ({ id, title, scheduledDate: '2026-12-01', stars: 1, completedDates: [], createdAt: 1, ...extra }) as TaskEntry;
const log = (id: string, metadata?: Record<string, string | number>) => ({ id, timestamp: 1, metadata });
const behavior = (logs: BehaviorEntry['logs'], categoryId: string | undefined = 'c1'): BehaviorEntry =>
  ({ id: 'b1', name: 'Shopee', categoryId, logs }) as BehaviorEntry;
const withField: Category = {
  id: 'c1',
  name: 'Shop',
  emoji: 'x',
  metadataFields: [{ key: 'f1', type: 'task', label: 'Task' }],
};
const noField: Category = { id: 'c1', name: 'Shop', emoji: 'x' };

describe('convertTaskNamedNotes', () => {
  it('links exact (trim, case-insensitive) matches and clears the note, keeping it in migratedNote', () => {
    const r = convertTaskNamedNotes(
      [behavior([log('l1', { notes: '  buy macbook CASE ' })])],
      [withField],
      [task('t1', 'Buy MacBook case')],
    );
    const l = r.behaviors[0].logs[0];
    expect(l.metadata).toEqual({ f1: 't1' });
    expect(l.migratedNote).toBe('  buy macbook CASE ');
    expect(r.report.converted).toBe(1);
  });
  it('leaves non-matching, partial and already-linked logs alone', () => {
    const logs = [log('a', { notes: 'Buy MacBook' }), log('b', { notes: 'Buy MacBook case', f1: 'other' }), log('c')];
    const r = convertTaskNamedNotes([behavior(logs)], [withField], [task('t1', 'Buy MacBook case')]);
    expect(r.behaviors[0]).toBe(r.behaviors[0]);
    expect(r.behaviors[0].logs).toEqual(logs);
    expect(r.report.converted).toBe(0);
  });
  it('skips ambiguous and archived tasks and counts them', () => {
    const r = convertTaskNamedNotes(
      [behavior([log('a', { notes: 'Dup' }), log('b', { notes: 'Old' })])],
      [withField],
      [task('t1', 'Dup'), task('t2', 'dup'), task('t3', 'Old', { archived: true })],
    );
    expect(r.report).toMatchObject({ converted: 0, ambiguous: 1, archived: 1 });
    expect(r.behaviors[0].logs[0].metadata).toEqual({ notes: 'Dup' });
  });
  it('adds a Task field to a category without one, and links behaviours without a category in the log itself', () => {
    const r = convertTaskNamedNotes(
      [
        behavior([log('a', { notes: 'X' })]),
        { ...behavior([log('z', { notes: 'X' })]), id: 'b2', categoryId: undefined },
      ],
      [noField],
      [task('t1', 'X')],
    );
    expect(r.categories[0].metadataFields?.[0].key).toBe(MIGRATION_TASK_FIELD_KEY);
    expect(r.report).toMatchObject({ converted: 2, categoriesGainedField: 1 });
    expect(r.behaviors[1].logs[0].metadata).toEqual({ [MIGRATION_TASK_FIELD_KEY]: 't1' });
  });
  it('is idempotent', () => {
    const first = convertTaskNamedNotes([behavior([log('a', { notes: 'X' })])], [noField], [task('t1', 'X')]);
    const second = convertTaskNamedNotes(first.behaviors, first.categories, [task('t1', 'X')]);
    expect(second.behaviors).toEqual(first.behaviors);
    expect(second.report.converted).toBe(0);
  });
  it('can be undone', () => {
    const first = convertTaskNamedNotes([behavior([log('a', { notes: 'X' })])], [withField], [task('t1', 'X')]);
    const back = undoTaskNoteConversion(first.behaviors, first.categories);
    expect(back[0].logs[0]).toEqual({ id: 'a', timestamp: 1, metadata: { notes: 'X' } });
  });
});

describe('cutoff', () => {
  it('leaves logs made at or after the cutoff alone', () => {
    const logs = [
      { ...log('old', { notes: 'X' }), timestamp: 5 },
      { ...log('new', { notes: 'X' }), timestamp: 20 },
    ];
    const r = convertTaskNamedNotes([behavior(logs)], [withField], [task('t1', 'X')], 0, 10);
    expect(r.behaviors[0].logs[0].metadata).toEqual({ f1: 't1' });
    expect(r.behaviors[0].logs[1].metadata).toEqual({ notes: 'X' });
  });
});

describe('withTaskField', () => {
  it('adds one only when missing', () => {
    expect(withTaskField(undefined)).toHaveLength(1);
    expect(withTaskField(withField.metadataFields)).toBe(withField.metadataFields);
  });
});
