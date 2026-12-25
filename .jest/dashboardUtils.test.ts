import type { BehaviorEntry } from '../src/types/behavior';
import type { DashboardWidget } from '../src/types/dashboard';
import type { TaskEntry } from '../src/types/task';
import { pickWidgetBehavior } from '../src/utils/dashboard-behavior-utils';
import { getDashboardTasks } from '../src/utils/dashboard-task-utils';
import {
  DEFAULT_DASHBOARDS,
  findWidgetAt,
  getDashboards,
  insertWidget,
  moveWidgetTo,
  packWidgets,
} from '../src/utils/dashboard-utils';

const widget = (id: string, size: DashboardWidget['size']): DashboardWidget => ({ id, type: 'needs', size });
const widgets = [widget('a', 'small'), widget('b', 'wide'), widget('c', 'small'), widget('d', 'large')];
const ids = (list: DashboardWidget[]) => list.map(({ id }) => id).join('');

describe('dashboard grid', () => {
  it('fills gaps with later small widgets', () => {
    const { cells, rows } = packWidgets(widgets, 2);
    expect(cells.map(({ id, x, y }) => [id, x, y])).toEqual([
      ['a', 0, 0],
      ['b', 0, 1],
      ['c', 1, 0],
      ['d', 0, 2],
    ]);
    expect(rows).toBe(4);
  });

  it('uses four columns on wide windows', () => {
    expect(packWidgets(widgets, 4).cells.map(({ x, y }) => [x, y])).toEqual([
      [0, 0],
      [1, 0],
      [3, 0],
      [0, 1],
    ]);
  });

  it('finds the widget under the finger, but not the dragged one', () => {
    const { cells } = packWidgets(widgets, 2);
    expect(findWidgetAt(cells, { x: 150, y: 20 }, 100, 'a')).toBe('c');
    expect(findWidgetAt(cells, { x: 20, y: 20 }, 100, 'a')).toBeUndefined();
  });

  it('moves a widget both ways and puts a removed one back', () => {
    expect(ids(moveWidgetTo(widgets, 'a', 'c'))).toBe('bcad');
    expect(ids(moveWidgetTo(widgets, 'd', 'b'))).toBe('adbc');
    expect(ids(insertWidget(widgets.slice(1), widgets[0], 0))).toBe('abcd');
    expect(ids(insertWidget(widgets, widgets[0], 2))).toBe('abcd');
  });

  it('shows the default dashboard until one is saved', () => {
    expect(getDashboards([])).toBe(DEFAULT_DASHBOARDS);
    const mine = [{ id: 'x', name: 'Mine', widgets: [] }];
    expect(getDashboards(mine)).toBe(mine);
  });
});

describe('dashboard widgets', () => {
  const now = Date.now();
  const entry = (id: string, logs: number, patch: Partial<BehaviorEntry> = {}) =>
    ({
      id,
      name: id,
      type: 'desirable',
      logs: Array.from({ length: logs }, (_, i) => ({ id: `${id}-${i}`, timestamp: now - i * 1000 })),
      ...patch,
    }) as unknown as BehaviorEntry;

  it('offers the most logged behavior, never an undesirable, private or archived one', () => {
    const behaviors = [
      entry('few', 1),
      entry('many', 3),
      entry('bad', 9, { type: 'undesirable' }),
      entry('secret', 9, { private: true }),
      entry('old', 9, { archivedAt: 1 }),
    ];
    expect(pickWidgetBehavior(behaviors, undefined, true)?.id).toBe('many');
    expect(pickWidgetBehavior(behaviors, 'few', true)?.id).toBe('few');
    expect(pickWidgetBehavior(behaviors, 'secret', true)).toBeUndefined();
    expect(pickWidgetBehavior(behaviors, 'old', false)).toBeUndefined();
  });

  it('lists Buy tasks first and done tasks last, without other shopping', () => {
    const today = '2026-12-25';
    const task = (id: string, patch: Partial<TaskEntry> = {}) =>
      ({ id, title: id, stars: 1, source: 'oneOff', scheduledDate: today, completedDates: [], ...patch }) as TaskEntry;
    const tasks = [
      task('done', { completedDates: [today] }),
      task('plain'),
      task('milk', { list: 'shopping' }),
      task('buy', { list: 'shopping', inventoryItemId: 'paste' }),
    ];
    expect(getDashboardTasks(tasks, [], today, 4).map(({ id }) => id)).toEqual(['buy', 'plain', 'done']);
  });
});
