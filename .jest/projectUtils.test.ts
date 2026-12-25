import { useProjectsStore } from '../src/store/projects-store';
import type { BehaviorEntry, Category } from '../src/types/behavior';
import type { NodeCondition, Project, ProjectNode } from '../src/types/project';
import { buildCondition, DEFAULT_CONDITION_DRAFT, draftFromCondition } from '../src/utils/project-node-form-utils';
import {
  countGoalDays,
  evaluateNode,
  findNewUnlocks,
  formatNumber,
  getDescendantIds,
  getMarkDoneHint,
  getNodeDepths,
  getNodeOpenedAt,
  getNodeState,
  layoutTree,
  type ProjectContext,
  splitProjects,
} from '../src/utils/project-utils';
import { cumulativeXpForLevel } from '../src/utils/xp-utils';

vi.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: vi.fn(async () => null), setItem: vi.fn(async () => undefined), removeItem: vi.fn() },
}));

const DAY = 24 * 60 * 60 * 1000;
const T0 = new Date(2026, 10, 1, 12).getTime();

const behavior = (id: string, logTimes: number[], extra: Partial<BehaviorEntry> = {}): BehaviorEntry => ({
  id,
  name: id,
  type: 'desirable',
  lastTimestamp: logTimes.at(-1) ?? null,
  metadata: {},
  logs: logTimes.map((timestamp, index) => ({ id: `${id}-${index}`, timestamp })),
  cooldownMinutes: 0,
  ...extra,
});

const node = (
  id: string,
  parentIds: string[],
  condition: ProjectNode['condition'],
  extra: Partial<ProjectNode> = {},
): ProjectNode => ({
  id,
  title: id,
  parentIds,
  condition,
  createdAt: T0,
  ...extra,
});

const project = (nodes: ProjectNode[], extra: Partial<Project> = {}): Project => ({
  id: 'p',
  name: 'P',
  emoji: '💪',
  color: '#4ade80',
  createdAt: T0,
  nodes,
  ...extra,
});

const ctx = (extra: Partial<ProjectContext> = {}): ProjectContext => ({
  behaviors: [],
  categories: [],
  tasks: [],
  checklists: [],
  dayCutoffHour: 0,
  now: T0 + 30 * DAY,
  ...extra,
});

const byId = (p: Project) => new Map(p.nodes.map(n => [n.id, n]));

describe('node state', () => {
  it('roots are open, children wait for every parent', () => {
    const p = project([
      node('a', [], { kind: 'manual' }, { unlockedAt: T0 + DAY }),
      node('b', [], { kind: 'manual' }),
      node('c', ['a', 'b'], { kind: 'manual' }),
      node('d', ['a'], { kind: 'manual' }),
    ]);
    const map = byId(p);
    expect(getNodeState(p.nodes[0], map)).toBe('unlocked');
    expect(getNodeState(p.nodes[1], map)).toBe('open');
    expect(getNodeState(p.nodes[2], map)).toBe('locked');
    expect(getNodeState(p.nodes[3], map)).toBe('open');
    expect(getNodeOpenedAt(p.nodes[3], map)).toBe(T0 + DAY);
  });
});

describe('logs condition', () => {
  const gym = behavior('gym', [T0 + 2 * DAY, T0 + 5 * DAY, T0 + 6 * DAY, T0 + 7 * DAY]);
  it('counts only logs after the node opened by default', () => {
    const p = project([
      node('join', [], { kind: 'manual' }, { unlockedAt: T0 + 4 * DAY }),
      node('reg', ['join'], { kind: 'logs', target: { behaviorId: 'gym' }, count: 3 }),
    ]);
    const result = evaluateNode(p.nodes[1], byId(p), ctx({ behaviors: [gym] }));
    expect(result.short).toBe('3/3 logs');
    expect(result.met).toBe(true);
  });
  it('all time counts every log', () => {
    const p = project([
      node(
        'n',
        [],
        { kind: 'logs', target: { behaviorId: 'gym' }, count: 10 },
        { window: 'allTime', createdAt: T0 + 20 * DAY },
      ),
    ]);
    const result = evaluateNode(p.nodes[0], byId(p), ctx({ behaviors: [gym] }));
    expect(result.short).toBe('4/10 logs');
    expect(result.progress).toBeCloseTo(0.4);
  });
  it('locked windowed nodes show no progress', () => {
    const p = project([
      node('a', [], { kind: 'manual' }),
      node('b', ['a'], { kind: 'logs', target: { behaviorId: 'gym' }, count: 1 }),
    ]);
    const result = evaluateNode(p.nodes[1], byId(p), ctx({ behaviors: [gym] }));
    expect(result).toMatchObject({ met: false, progress: 0, short: 'Locked' });
  });
  it('whole group adds up members', () => {
    const a = behavior('a', [T0 + DAY], { group: 'Omachi' });
    const b = behavior('b', [T0 + DAY, T0 + 2 * DAY], { group: 'Omachi' });
    const p = project([node('n', [], { kind: 'logs', target: { behaviorId: 'a', wholeGroup: true }, count: 3 })]);
    expect(evaluateNode(p.nodes[0], byId(p), ctx({ behaviors: [a, b] })).met).toBe(true);
  });
  it('missing behaviour never unlocks', () => {
    const p = project([node('n', [], { kind: 'logs', target: { behaviorId: 'gone' }, count: 0 })]);
    expect(evaluateNode(p.nodes[0], byId(p), ctx()).missing).toBe(true);
    expect(findNewUnlocks(p, ctx())).toEqual([]);
  });
});

describe('rank condition', () => {
  it('uses current rank regardless of window', () => {
    const logs = Array.from({ length: 60 }, (_, index) => T0 - index * DAY);
    const walk = behavior('walk', logs, { xpEnabled: true });
    const p = project([node('n', [], { kind: 'rank', target: { behaviorId: 'walk' }, level: 2 })]);
    const result = evaluateNode(p.nodes[0], byId(p), ctx({ behaviors: [walk] }));
    expect(cumulativeXpForLevel(2)).toBeLessThanOrEqual(600);
    expect(result.met).toBe(true);
    expect(result.short).toMatch(/^Rank /);
  });
});

describe('duration, task, checklist', () => {
  it('sums timed logs in minutes', () => {
    const guitar = behavior('g', []);
    guitar.logs = [
      { id: '1', timestamp: T0 + DAY, endTimestamp: T0 + DAY + 30 * 60000 },
      { id: '2', timestamp: T0 + 2 * DAY, endTimestamp: T0 + 2 * DAY + 45 * 60000 },
    ];
    const p = project([node('n', [], { kind: 'duration', target: { behaviorId: 'g' }, minutes: 60 })]);
    const result = evaluateNode(p.nodes[0], byId(p), ctx({ behaviors: [guitar] }));
    expect(result).toMatchObject({ met: true, short: '60m/60m' });
  });
  it('task unlocks once done', () => {
    const task = {
      id: 't',
      title: 'Sign up',
      scheduledDate: '2026-11-01',
      stars: 0 as const,
      completedDates: ['2026-11-03'],
      createdAt: T0,
    };
    const p = project([node('n', [], { kind: 'task', taskId: 't' })]);
    expect(findNewUnlocks(p, ctx({ tasks: [task] }))).toEqual(['n']);
  });
  it('task node without a task is ticked by hand and never auto-unlocks', () => {
    const p = project([node('n', [], { kind: 'task' })]);
    expect(evaluateNode(p.nodes[0], byId(p), ctx())).toMatchObject({ met: false, short: 'Tick by hand' });
    expect(findNewUnlocks(p, ctx())).toEqual([]);
    expect(buildCondition({ ...DEFAULT_CONDITION_DRAFT, kind: 'task' })).toEqual({ kind: 'task' });
  });
  it('checklist counts finished days since it opened', () => {
    const checklist = {
      id: 'c',
      name: 'Morning',
      items: [],
      createdAt: T0,
      completedDates: ['2026-10-30', '2026-11-02', '2026-11-03'],
    };
    const p = project([node('n', [], { kind: 'checklist', checklistId: 'c', times: 3 })]);
    expect(evaluateNode(p.nodes[0], byId(p), ctx({ checklists: [checklist] })).short).toBe('2/3 times');
  });
});

describe('metadata conditions', () => {
  const category: Category = {
    id: 'food',
    name: 'Food',
    emoji: '🍗',
    metadataFields: [{ key: 'protein', label: 'Protein', unit: 'g', dailyGoal: 100 }],
    goalSkippedDates: ['2026-11-05'],
  };
  const meal = (day: number, protein: number) => ({
    id: `m${day}-${protein}`,
    timestamp: T0 + day * DAY,
    metadata: { protein },
  });
  const chicken = behavior('chicken', [], { categoryId: 'food' });
  chicken.logs = [
    meal(1, 120),
    meal(2, 60),
    meal(3, 110),
    meal(4, 10),
    meal(5, 100),
    { ...meal(5, 999), batchBehaviorId: 'x' },
  ];

  it('totals a field and ignores batch ingredient logs', () => {
    const p = project([node('n', [], { kind: 'metadataTotal', fieldKey: 'protein', amount: 500 })]);
    expect(evaluateNode(p.nodes[0], byId(p), ctx({ behaviors: [chicken], categories: [category] })).short).toBe(
      '400/500 g',
    );
  });
  it('counts goal days and streaks, skipped days neither count nor break', () => {
    const p = project([node('n', [], { kind: 'goalDays', categoryId: 'food', fieldKey: 'protein', days: 3 })]);
    const c = ctx({ behaviors: [chicken], categories: [category] });
    expect(evaluateNode(p.nodes[0], byId(p), c).short).toBe('3/3 days');
    const streak = project([
      node('n', [], { kind: 'goalDays', categoryId: 'food', fieldKey: 'protein', days: 3, inARow: true }),
    ]);
    // Nov 2 (120), Nov 3 (60 breaks), Nov 4 (110), Nov 5 (10) skipped, Nov 6 (100): best streak 2.
    expect(evaluateNode(streak.nodes[0], byId(streak), c).short).toBe('2/3 days');
  });
  it('countGoalDays keeps a streak alive through today while today is short', () => {
    const totals = new Map([
      ['2026-11-01', 100],
      ['2026-11-02', 100],
    ]);
    expect(countGoalDays(totals, 100, '2026-11-01', '2026-11-03', new Set(), true)).toBe(2);
  });
});

describe('unlock waves', () => {
  it('unlocks a chain of all-time nodes in one pass', () => {
    const gym = behavior('gym', [T0 + DAY, T0 + 2 * DAY]);
    const p = project([
      node('a', [], { kind: 'logs', target: { behaviorId: 'gym' }, count: 1 }),
      node('b', ['a'], { kind: 'logs', target: { behaviorId: 'gym' }, count: 2 }, { window: 'allTime' }),
      node('c', ['b'], { kind: 'logs', target: { behaviorId: 'gym' }, count: 1 }),
      node('d', ['b'], { kind: 'manual' }),
    ]);
    expect(findNewUnlocks(p, ctx({ behaviors: [gym] }))).toEqual(['a', 'b']);
  });
});

describe('structure and layout', () => {
  const p = project([
    node('root', [], { kind: 'manual' }, { unlockedAt: T0 }),
    node('l', ['root'], { kind: 'manual' }),
    node('r', ['root'], { kind: 'manual' }),
    node('merge', ['l', 'r', 'root'], { kind: 'manual' }),
  ]);
  it('depth is the longest parent chain', () => {
    expect(Object.fromEntries(getNodeDepths(p))).toEqual({ root: 0, l: 1, r: 1, merge: 2 });
  });
  it('descendants include the node itself', () => {
    expect([...getDescendantIds(p, 'l')].sort()).toEqual(['l', 'merge']);
  });
  const metrics = { mainGap: 100, crossGap: 80, padding: 50 };
  const pos = (layout: ReturnType<typeof layoutTree>, id: string) => layout.nodes.find(n => n.id === id)!;
  it('grows down by default and centers each level', () => {
    const layout = layoutTree(p, metrics, 50);
    expect(layout.width).toBe(180);
    expect(layout.height).toBe(300);
    expect(pos(layout, 'root')).toEqual({ id: 'root', x: 90, y: 50 });
    expect(pos(layout, 'l')).toEqual({ id: 'l', x: 50, y: 150 });
    expect(pos(layout, 'merge').y).toBe(250);
    expect(layout.segments.every(s => s.x1 === s.x2 || s.y1 === s.y2)).toBe(true);
  });
  it('rotates and flips', () => {
    const up = layoutTree({ ...p, direction: 'up' }, metrics, 50);
    expect(pos(up, 'root').y).toBe(250);
    const right = layoutTree({ ...p, direction: 'right' }, metrics, 50);
    expect(right.width).toBe(300);
    expect(pos(right, 'root')).toEqual({ id: 'root', x: 50, y: 90 });
    expect(pos(right, 'l').y).toBe(50);
    const flipped = layoutTree({ ...p, direction: 'right', flipped: true }, metrics, 50);
    expect(pos(flipped, 'l').y).toBe(130);
    const left = layoutTree({ ...p, direction: 'left' }, metrics, 50);
    expect(pos(left, 'root').x).toBe(250);
  });
});

it('formats numbers with separators', () => {
  expect(formatNumber(1234.567)).toBe('1,234.57');
  expect(formatNumber(12)).toBe('12');
});

describe('node form drafts', () => {
  it('round-trips conditions', () => {
    const conditions: NodeCondition[] = [
      { kind: 'rank', target: { behaviorId: 'w', wholeGroup: true }, level: 4 },
      { kind: 'logs', target: { behaviorId: 'g' }, count: 12 },
      { kind: 'duration', target: { behaviorId: 'g' }, minutes: 90 },
      { kind: 'metadataTotal', categoryId: 'food', fieldKey: 'p', amount: 2000 },
      { kind: 'goalDays', categoryId: 'food', fieldKey: 'p', days: 5, goal: 120, inARow: true },
      { kind: 'task', taskId: 't' },
      { kind: 'checklist', checklistId: 'c', times: 3 },
      { kind: 'manual' },
    ];
    for (const condition of conditions) expect(buildCondition(draftFromCondition(condition))).toEqual(condition);
  });
  it('reports what is missing', () => {
    expect(buildCondition({ ...DEFAULT_CONDITION_DRAFT, kind: 'logs' })).toEqual({ error: 'Pick a behaviour.' });
    expect(buildCondition({ ...DEFAULT_CONDITION_DRAFT, kind: 'logs', behaviorId: 'g', amount: '0' })).toEqual({
      error: 'Say how many logs.',
    });
  });
});

describe('done projects', () => {
  const ready = node('a', [], { kind: 'logs', target: { behaviorId: 'b' }, count: 1 });
  const context = ctx({ behaviors: [behavior('b', [T0 + DAY])], now: T0 + 2 * DAY });

  it('stops unlocking once marked done', () => {
    expect(findNewUnlocks(project([ready]), context)).toEqual(['a']);
    expect(findNewUnlocks(project([ready], { doneAt: T0 }), context)).toEqual([]);
  });

  it('splits archived from active, newest done first', () => {
    const list = [
      project([], { id: 'old', doneAt: T0 }),
      project([], { id: 'live' }),
      project([], { id: 'new', doneAt: T0 + DAY }),
    ];
    const { active, archived } = splitProjects(list);
    expect(active.map(item => item.id)).toEqual(['live']);
    expect(archived.map(item => item.id)).toEqual(['new', 'old']);
  });

  it('warns about locked nodes only when there are some', () => {
    expect(getMarkDoneHint({ unlocked: 1, total: 2 })).toMatch(/^1 node is still locked/);
    expect(getMarkDoneHint({ unlocked: 2, total: 2 })).toMatch(/^It moves to Archived/);
  });

  it('is archived by markProjectDone and restored by reopenProject', () => {
    const store = useProjectsStore.getState();
    const id = store.addProject({ name: 'P', emoji: '💪', color: '#4ade80' });
    store.markProjectDone(id, T0);
    expect(useProjectsStore.getState().projects.find(item => item.id === id)?.doneAt).toBe(T0);
    store.reopenProject(id);
    expect(useProjectsStore.getState().projects.find(item => item.id === id)).not.toHaveProperty('doneAt');
  });
});
