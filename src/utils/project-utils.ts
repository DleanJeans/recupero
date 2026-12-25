import type { BehaviorEntry, Category, MetadataField } from '../types/behavior';
import type { Checklist } from '../types/checklist';
import type { NodeBehaviorTarget, NodeCondition, Project, ProjectNode, TreeDirection } from '../types/project';
import type { TaskEntry } from '../types/task';
import { getGroupMembers } from './behavior-group-utils';
import { addDaysToDateString, toDateString } from './date-utils';
import { roundTo2 } from './number-utils';
import { getRank } from './rank-utils';
import { cumulativeXpForLevel, getEffectiveXp, getLevel } from './xp-utils';

export type NodeState = 'unlocked' | 'open' | 'locked';

export interface ProjectContext {
  behaviors: BehaviorEntry[];
  categories: Category[];
  tasks: TaskEntry[];
  checklists: Checklist[];
  dayCutoffHour: number;
  now: number;
}

export interface NodeProgress {
  met: boolean;
  /** 0 to 1. */
  progress: number;
  /** Short value for the node label, e.g. "7/12 logs", "Rank C". */
  short: string;
  /** Missing behaviour, task, checklist or field: the node can't unlock until it's picked again. */
  missing?: boolean;
}

export const PROJECT_COLORS = ['#4ade80', '#60a5fa', '#fb923c', '#b388ff', '#f472b6', '#fbbf24', '#2dd4bf'];

export const CONDITION_KINDS: Array<{ kind: NodeCondition['kind']; label: string; emoji: string }> = [
  { kind: 'rank', label: 'Rank', emoji: '🏅' },
  { kind: 'logs', label: 'Logs', emoji: '🔢' },
  { kind: 'duration', label: 'Time', emoji: '⏱️' },
  { kind: 'metadataTotal', label: 'Total', emoji: '🥩' },
  { kind: 'goalDays', label: 'Goal days', emoji: '🎯' },
  { kind: 'task', label: 'Task', emoji: '✅' },
  { kind: 'checklist', label: 'Checklist', emoji: '📋' },
  { kind: 'manual', label: 'By hand', emoji: '👆' },
];

/** 1234.5 -> "1,234.5". */
export function formatNumber(value: number): string {
  const [whole, fraction] = String(roundTo2(value)).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fraction ? `${grouped}.${fraction}` : grouped;
}

const nodeById = (project: Project) => new Map(project.nodes.map(node => [node.id, node]));

/** Unlocked, open (every parent unlocked) or locked. */
export function getNodeState(node: ProjectNode, byId: Map<string, ProjectNode>): NodeState {
  if (node.unlockedAt != null) return 'unlocked';
  return node.parentIds.every(id => byId.get(id)?.unlockedAt != null) ? 'open' : 'locked';
}

/** When the node started counting: when it was made, or when its last parent unlocked, whichever is later. */
export function getNodeOpenedAt(node: ProjectNode, byId: Map<string, ProjectNode>): number {
  let openedAt = node.createdAt;
  for (const id of node.parentIds) {
    const parentUnlockedAt = byId.get(id)?.unlockedAt;
    if (parentUnlockedAt != null && parentUnlockedAt > openedAt) openedAt = parentUnlockedAt;
  }
  return openedAt;
}

function usesWindow(condition: NodeCondition): boolean {
  return condition.kind !== 'rank' && condition.kind !== 'task' && condition.kind !== 'manual';
}

function getTargetBehaviors(target: NodeBehaviorTarget, behaviors: BehaviorEntry[]): BehaviorEntry[] {
  const behavior = behaviors.find(candidate => candidate.id === target.behaviorId);
  if (!behavior) return [];
  return target.wholeGroup && behavior.group ? getGroupMembers(behaviors, behavior) : [behavior];
}

function findField(
  categories: Category[],
  categoryId: string | undefined,
  fieldKey: string,
): { field: MetadataField; category: Category } | undefined {
  for (const category of categories) {
    if (categoryId && category.id !== categoryId) continue;
    const field = category.metadataFields?.find(candidate => candidate.key === fieldKey);
    if (field) return { field, category };
  }
  return undefined;
}

const ratio = (value: number, target: number) => (target > 0 ? Math.max(0, Math.min(1, value / target)) : 1);
const count = (value: number, target: number, unit: string): NodeProgress => ({
  met: value >= target,
  progress: ratio(value, target),
  short: `${formatNumber(Math.min(value, target))}/${formatNumber(target)}${unit ? ` ${unit}` : ''}`,
});

/** Per-day totals of a metadata field (operational days), skipping ingredient logs of cooked batches. */
export function getFieldDailyTotals(
  behaviors: BehaviorEntry[],
  categoryId: string | undefined,
  fieldKey: string,
  since: number,
  dayCutoffHour: number,
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const behavior of behaviors) {
    if (categoryId && behavior.categoryId !== categoryId) continue;
    for (const log of behavior.logs) {
      if (log.timestamp < since || log.batchBehaviorId || !log.metadata) continue;
      const value = log.metadata[fieldKey];
      if (typeof value !== 'number') continue;
      const date = toDateString(new Date(log.timestamp), dayCutoffHour);
      totals.set(date, (totals.get(date) ?? 0) + value);
    }
  }
  return totals;
}

/** Days from the window start up to today where the total reached `goal`. Today counts once it's reached.
 *  Skipped goal days (dinners out) neither count nor break a streak. With `inARow`, returns the best streak. */
export function countGoalDays(
  totals: Map<string, number>,
  goal: number,
  startDate: string,
  todayStr: string,
  skipped: ReadonlySet<string>,
  inARow: boolean,
): number {
  let total = 0;
  let streak = 0;
  let best = 0;
  for (let date = startDate; date <= todayStr; date = addDaysToDateString(date, 1)) {
    if (skipped.has(date)) continue;
    const hit = (totals.get(date) ?? 0) >= goal;
    if (hit) {
      total++;
      streak++;
      best = Math.max(best, streak);
    } else if (date !== todayStr) {
      streak = 0;
    }
  }
  return inARow ? best : total;
}

/** How far a node is toward its condition. `since` is where counting starts (0 for all time). */
export function evaluateCondition(condition: NodeCondition, since: number, ctx: ProjectContext): NodeProgress {
  const { behaviors, dayCutoffHour, now } = ctx;
  switch (condition.kind) {
    case 'manual':
      return { met: false, progress: 0, short: 'Tick by hand' };
    case 'task': {
      if (!condition.taskId) return { met: false, progress: 0, short: 'Tick by hand' };
      const task = ctx.tasks.find(candidate => candidate.id === condition.taskId);
      if (!task) return { met: false, progress: 0, short: 'Missing task', missing: true };
      const done = task.completedDates.length > 0;
      return { met: done, progress: done ? 1 : 0, short: done ? 'Done' : 'Task' };
    }
    case 'checklist': {
      const checklist = ctx.checklists.find(candidate => candidate.id === condition.checklistId);
      if (!checklist) return { met: false, progress: 0, short: 'Missing checklist', missing: true };
      const sinceDate = since > 0 ? toDateString(new Date(since), dayCutoffHour) : '';
      const times = (checklist.completedDates ?? []).filter(date => date >= sinceDate).length;
      return count(times, condition.times, 'times');
    }
    case 'rank': {
      const members = getTargetBehaviors(condition.target, behaviors);
      if (members.length === 0) return { met: false, progress: 0, short: 'Missing', missing: true };
      const xp = Math.max(...members.map(member => getEffectiveXp(member, now, dayCutoffHour)));
      const level = getLevel(xp);
      return {
        met: level >= condition.level,
        progress: ratio(xp, cumulativeXpForLevel(condition.level)),
        short: level >= condition.level ? `Rank ${getRank(level)}` : `${getRank(level)} → ${getRank(condition.level)}`,
      };
    }
    case 'logs':
    case 'duration': {
      const members = getTargetBehaviors(condition.target, behaviors);
      if (members.length === 0) return { met: false, progress: 0, short: 'Missing', missing: true };
      let logCount = 0;
      let minutes = 0;
      for (const member of members) {
        for (const log of member.logs) {
          if (log.timestamp < since || log.batchBehaviorId) continue;
          logCount++;
          if (log.endTimestamp != null) minutes += Math.max(0, log.endTimestamp - log.timestamp) / 60000;
        }
      }
      if (condition.kind === 'logs') return count(logCount, condition.count, 'logs');
      return formatMinutesProgress(Math.floor(minutes), condition.minutes);
    }
    case 'metadataTotal': {
      const found = findField(ctx.categories, condition.categoryId, condition.fieldKey);
      if (!found) return { met: false, progress: 0, short: 'Missing field', missing: true };
      const totals = getFieldDailyTotals(behaviors, condition.categoryId, condition.fieldKey, since, dayCutoffHour);
      let sum = 0;
      for (const value of totals.values()) sum += value;
      return count(Math.round(sum), condition.amount, found.field.unit ?? '');
    }
    case 'goalDays': {
      const found = findField(ctx.categories, condition.categoryId, condition.fieldKey);
      const goal = condition.goal ?? found?.field.dailyGoal;
      if (!found || goal == null || goal <= 0) return { met: false, progress: 0, short: 'Missing goal', missing: true };
      const totals = getFieldDailyTotals(behaviors, condition.categoryId, condition.fieldKey, since, dayCutoffHour);
      const todayStr = toDateString(new Date(now), dayCutoffHour);
      const firstLogDate = [...totals.keys()].sort()[0];
      const startDate = since > 0 ? toDateString(new Date(since), dayCutoffHour) : (firstLogDate ?? todayStr);
      const days = countGoalDays(
        totals,
        goal,
        startDate,
        todayStr,
        new Set(found.category.goalSkippedDates ?? []),
        !!condition.inARow,
      );
      return count(days, condition.days, 'days');
    }
  }
}

function formatMinutesProgress(minutes: number, target: number): NodeProgress {
  const fmt = (value: number) => (target >= 120 ? `${formatNumber(Math.floor(value / 6) / 10)}h` : `${value}m`);
  return {
    met: minutes >= target,
    progress: ratio(minutes, target),
    short: `${fmt(Math.min(minutes, target))}/${fmt(target)}`,
  };
}

/** Progress of one node in its project. Unlocked nodes report full progress; locked ones report 0 for windowed
 *  conditions because they haven't started counting yet. */
export function evaluateNode(node: ProjectNode, byId: Map<string, ProjectNode>, ctx: ProjectContext): NodeProgress {
  const state = getNodeState(node, byId);
  if (state === 'unlocked') return { met: true, progress: 1, short: formatShortDate(node.unlockedAt!) };
  const windowed = usesWindow(node.condition) && node.window !== 'allTime';
  if (state === 'locked' && windowed) {
    const preview = evaluateCondition(node.condition, Number.MAX_SAFE_INTEGER, ctx);
    return { ...preview, met: false, progress: 0, short: preview.missing ? preview.short : 'Locked' };
  }
  const since = windowed ? getNodeOpenedAt(node, byId) : 0;
  const result = evaluateCondition(node.condition, since, ctx);
  return state === 'locked' ? { ...result, met: false, short: result.missing ? result.short : 'Locked' } : result;
}

/** Open nodes whose condition is met, unlocking in waves so a node opened by a fresh unlock is checked too. */
export function findNewUnlocks(project: Project, ctx: ProjectContext): string[] {
  if (project.doneAt != null) return [];
  const unlocked: string[] = [];
  let nodes = project.nodes;
  for (let pass = 0; pass < nodes.length; pass++) {
    const byId = new Map(nodes.map(node => [node.id, node]));
    const wave = nodes.filter(
      node =>
        getNodeState(node, byId) === 'open' &&
        node.condition.kind !== 'manual' &&
        !(node.condition.kind === 'task' && !node.condition.taskId) &&
        evaluateNode(node, byId, ctx).met,
    );
    if (wave.length === 0) break;
    const waveIds = new Set(wave.map(node => node.id));
    unlocked.push(...waveIds);
    nodes = nodes.map(node => (waveIds.has(node.id) ? { ...node, unlockedAt: ctx.now } : node));
  }
  return unlocked;
}

/** The node and everything below it: picking one of these as a parent would make a loop. */
export function getDescendantIds(project: Project, nodeId: string): Set<string> {
  const result = new Set<string>([nodeId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const node of project.nodes) {
      if (!result.has(node.id) && node.parentIds.some(id => result.has(id))) {
        result.add(node.id);
        grew = true;
      }
    }
  }
  return result;
}

export function getChildren(project: Project, nodeId: string): ProjectNode[] {
  return project.nodes.filter(node => node.parentIds.includes(nodeId));
}

export interface ProjectSummary {
  unlocked: number;
  total: number;
  /** Open node with the most progress, for "Next: Gym regular 7/12 logs". */
  closest?: { node: ProjectNode; progress: NodeProgress };
}

export function getProjectSummary(project: Project, ctx: ProjectContext): ProjectSummary {
  const byId = nodeById(project);
  let closest: ProjectSummary['closest'];
  for (const node of project.nodes) {
    if (getNodeState(node, byId) !== 'open') continue;
    const progress = evaluateNode(node, byId, ctx);
    if (!closest || progress.progress > closest.progress.progress) closest = { node, progress };
  }
  return {
    unlocked: project.nodes.filter(node => node.unlockedAt != null).length,
    total: project.nodes.length,
    closest,
  };
}

/** Projects still being worked on, and the archived (done) ones, newest done first. */
export function splitProjects(projects: Project[]): { active: Project[]; archived: Project[] } {
  return {
    active: projects.filter(project => project.doneAt == null),
    archived: projects.filter(project => project.doneAt != null).sort((a, b) => b.doneAt! - a.doneAt!),
  };
}

/** Body of the "Mark as done?" sheet. */
export function getMarkDoneHint(summary: Pick<ProjectSummary, 'unlocked' | 'total'>): string {
  const locked = summary.total - summary.unlocked;
  const warning =
    locked === 0 ? '' : `${locked} ${locked === 1 ? 'node is' : 'nodes are'} still locked and will stop unlocking. `;
  return `${warning}It moves to Archived. You can reopen it any time.`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function formatShortDate(timestamp: number): string {
  const date = new Date(timestamp);
  return `${MONTHS[date.getMonth()]} ${date.getDate()}`;
}

/** One line describing what unlocks the node, e.g. "12 Gym logs", "Walk reaches rank B". */
export function describeCondition(
  condition: NodeCondition,
  ctx: Pick<ProjectContext, 'behaviors' | 'categories' | 'tasks' | 'checklists'>,
): string {
  const behaviorName = (target: NodeBehaviorTarget) => {
    const behavior = ctx.behaviors.find(candidate => candidate.id === target.behaviorId);
    if (!behavior) return 'a deleted behaviour';
    return target.wholeGroup && behavior.group ? `any ${behavior.group}` : behavior.name;
  };
  const field = (categoryId: string | undefined, fieldKey: string) =>
    findField(ctx.categories, categoryId, fieldKey)?.field;
  switch (condition.kind) {
    case 'manual':
      return 'Tick it off by hand';
    case 'task':
      if (!condition.taskId) return 'Mark it complete by hand';
      return `Finish "${ctx.tasks.find(task => task.id === condition.taskId)?.title ?? 'a deleted task'}"`;
    case 'checklist': {
      const name =
        ctx.checklists.find(checklist => checklist.id === condition.checklistId)?.name ?? 'a deleted checklist';
      return `Finish ${name} ${condition.times} ${condition.times === 1 ? 'time' : 'times'}`;
    }
    case 'rank':
      return `${behaviorName(condition.target)} reaches rank ${getRank(condition.level)}`;
    case 'logs':
      return `${condition.count} ${behaviorName(condition.target)} logs`;
    case 'duration':
      return `${formatDuration(condition.minutes)} of ${behaviorName(condition.target)}`;
    case 'metadataTotal': {
      const found = field(condition.categoryId, condition.fieldKey);
      return `${formatNumber(condition.amount)}${found?.unit ? ` ${found.unit}` : ''} ${found?.label ?? 'of a deleted field'} in total`;
    }
    case 'goalDays': {
      const found = field(condition.categoryId, condition.fieldKey);
      return `${found?.label ?? 'Deleted field'} goal hit ${condition.days} days${condition.inARow ? ' in a row' : ''}`;
    }
  }
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest > 0 ? `${hours} h ${rest} min` : `${hours} h`;
}

/** Behaviour a node is about, for its "Log" button. */
export function getConditionBehaviorId(condition: NodeCondition): string | undefined {
  return 'target' in condition ? condition.target.behaviorId : undefined;
}

// ── Layout ──

export interface TreeLayoutMetrics {
  /** Distance between depth levels along the growth axis. */
  mainGap: number;
  /** Distance between siblings across the growth axis. */
  crossGap: number;
  /** Space around the tree. */
  padding: number;
}

export interface PlacedNode {
  id: string;
  x: number;
  y: number;
}

export interface TreeLayout {
  nodes: PlacedNode[];
  /** Axis-aligned connector segments, each from one point to another. */
  segments: Array<{ x1: number; y1: number; x2: number; y2: number; fromUnlocked: boolean }>;
  width: number;
  height: number;
}

export function isHorizontal(direction: TreeDirection): boolean {
  return direction === 'right' || direction === 'left';
}

/** Depth of each node: the longest chain of parents above it, so a merge node sits below all its parents. */
export function getNodeDepths(project: Project): Map<string, number> {
  const byId = nodeById(project);
  const depths = new Map<string, number>();
  const visiting = new Set<string>();
  const depthOf = (node: ProjectNode): number => {
    const known = depths.get(node.id);
    if (known != null) return known;
    if (visiting.has(node.id)) return 0;
    visiting.add(node.id);
    let depth = 0;
    for (const id of node.parentIds) {
      const parent = byId.get(id);
      if (parent) depth = Math.max(depth, depthOf(parent) + 1);
    }
    visiting.delete(node.id);
    depths.set(node.id, depth);
    return depth;
  };
  for (const node of project.nodes) depthOf(node);
  return depths;
}

/**
 * Lays the tree out in levels, then turns it to face `direction` and mirrors it when `flipped`.
 * Siblings are ordered by the average slot of their parents to keep lines from crossing.
 * Connectors are elbows: out along the growth axis, across, then into the child.
 */
export function layoutTree(project: Project, metrics: TreeLayoutMetrics, turnOffset: number): TreeLayout {
  const direction = project.direction ?? 'down';
  const depths = getNodeDepths(project);
  const levels: ProjectNode[][] = [];
  for (const node of project.nodes) {
    const depth = depths.get(node.id) ?? 0;
    (levels[depth] ??= []).push(node);
  }
  const slot = new Map<string, number>();
  levels.forEach((level, depth) => {
    if (depth > 0) {
      const score = (node: ProjectNode) => {
        const placed = node.parentIds.map(id => slot.get(id)).filter((value): value is number => value != null);
        return placed.length > 0 ? placed.reduce((sum, value) => sum + value, 0) / placed.length : 0;
      };
      level.sort((a, b) => score(a) - score(b) || a.createdAt - b.createdAt);
    }
    level.forEach((node, index) => {
      slot.set(node.id, index - (level.length - 1) / 2);
    });
  });

  const maxWidth = Math.max(1, ...levels.map(level => level?.length ?? 0));
  const crossSize = (maxWidth - 1) * metrics.crossGap + metrics.padding * 2;
  const mainSize = Math.max(0, levels.length - 1) * metrics.mainGap + metrics.padding * 2;
  const reverseMain = direction === 'up' || direction === 'left';
  const flip = !!project.flipped;

  // main/cross → screen point.
  const toScreen = (main: number, cross: number) => {
    const m = reverseMain ? mainSize - main : main;
    const c = flip ? crossSize - cross : cross;
    return isHorizontal(direction) ? { x: m, y: c } : { x: c, y: m };
  };
  const mainOf = (id: string) => metrics.padding + (depths.get(id) ?? 0) * metrics.mainGap;
  const crossOf = (id: string) => crossSize / 2 + (slot.get(id) ?? 0) * metrics.crossGap;

  const nodes = project.nodes.map(node => ({ id: node.id, ...toScreen(mainOf(node.id), crossOf(node.id)) }));
  const byId = nodeById(project);
  const segments: TreeLayout['segments'] = [];
  for (const child of project.nodes) {
    for (const parentId of child.parentIds) {
      const parent = byId.get(parentId);
      if (!parent) continue;
      const fromUnlocked = parent.unlockedAt != null;
      const m0 = mainOf(parentId);
      const m1 = mainOf(child.id);
      const c0 = crossOf(parentId);
      const c1 = crossOf(child.id);
      const turn = m1 - metrics.mainGap + turnOffset;
      const points = [
        [m0, c0],
        [turn, c0],
        [turn, c1],
        [m1, c1],
      ].map(([main, cross]) => toScreen(main, cross));
      for (let index = 0; index < points.length - 1; index++) {
        const a = points[index];
        const b = points[index + 1];
        if (a.x === b.x && a.y === b.y) continue;
        segments.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, fromUnlocked });
      }
    }
  }
  const size = isHorizontal(direction)
    ? { width: mainSize, height: crossSize }
    : { width: crossSize, height: mainSize };
  return { nodes, segments, ...size };
}

/** Canvas positions: saved ones, else where the tree layout would put the node. */
export function getCanvasPositions(project: Project, fallback: TreeLayout): Map<string, { x: number; y: number }> {
  const auto = new Map(fallback.nodes.map(node => [node.id, { x: node.x, y: node.y }]));
  return new Map(project.nodes.map(node => [node.id, node.canvas ?? auto.get(node.id) ?? { x: 0, y: 0 }]));
}

/** A straight line between two points as a rotated bar: its center, length and angle in degrees. */
export function getLineGeometry(x1: number, y1: number, x2: number, y2: number) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return {
    cx: (x1 + x2) / 2,
    cy: (y1 + y2) / 2,
    length: Math.hypot(dx, dy),
    angle: (Math.atan2(dy, dx) * 180) / Math.PI,
  };
}
