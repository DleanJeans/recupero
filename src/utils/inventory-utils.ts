import type { BehaviorEntry } from '../types/behavior';
import type { InventoryChange, InventoryHistoryEntry, InventoryItem, InventoryStock } from '../types/inventory';
import type { TaskEntry } from '../types/task';
import { Colors } from './colors';
import { MS_PER_DAY } from './date-utils';

/** Logs of this many last days set the pace. */
export const PACE_DAYS = 30;
/** A behavior logged for a shorter time than this is still read as a week, so one log isn't "every day". */
const PACE_MIN_DAYS = 7;
/** With this many days left or fewer, the bar turns red. */
const URGENT_DAYS = 3;
export const DEFAULT_LOW_DAYS = 7;
export const DEFAULT_LOW_COUNT = 1;
export const ALL_PLACES = 'All';

/** Rounds away float dust, e.g. 0.30000000000000004. */
const clean = (value: number) => Math.round(value * 1000) / 1000;

/** Logs that use up supplies: ingredients recorded by cooking a batch don't, those eaten in a quick meal do. */
function getUsingLogs(behavior: BehaviorEntry | undefined) {
  return (behavior?.logs ?? []).filter(log => log.batchBehaviorId == null || log.mealLogId != null);
}

/** Logs a day over the last PACE_DAYS. Undefined when there are none. */
export function getLogsPerDay(behavior: BehaviorEntry | undefined, now: number): number | undefined {
  const times = getUsingLogs(behavior)
    .map(log => log.timestamp)
    .filter(ts => ts <= now);
  const recent = times.filter(ts => ts > now - PACE_DAYS * MS_PER_DAY);
  if (recent.length === 0) return undefined;
  const first = times.reduce((min, ts) => Math.min(min, ts), now);
  const span = Math.min(PACE_DAYS, Math.max(PACE_MIN_DAYS, (now - first) / MS_PER_DAY));
  return recent.length / span;
}

/** Replays an item's changes and the logs that use it, oldest first. Never goes below zero. */
export function replayInventory(
  item: InventoryItem,
  changes: readonly InventoryChange[],
  behaviorById: ReadonlyMap<string, BehaviorEntry>,
): { left: number; history: InventoryHistoryEntry[] } {
  const own = changes.filter(change => change.itemId === item.id).sort((a, b) => a.ts - b.ts);
  if (own.length === 0) return { left: 0, history: [] };
  const usedBy = new Set(
    own.flatMap(change => (change.kind === 'use' && change.behaviorId ? [change.behaviorId] : [])),
  );
  const logs = [...usedBy]
    .flatMap(behaviorId =>
      getUsingLogs(behaviorById.get(behaviorId))
        .filter(log => log.timestamp >= own[0].ts)
        .map(log => ({ id: log.id, ts: log.timestamp, behaviorId })),
    )
    .sort((a, b) => a.ts - b.ts);

  const history: InventoryHistoryEntry[] = [];
  let left = 0;
  let use: InventoryChange | undefined;
  let nextLog = 0;
  const applyLogsBefore = (ts: number) => {
    for (; nextLog < logs.length && logs[nextLog].ts < ts; nextLog++) {
      const log = logs[nextLog];
      if (use?.behaviorId !== log.behaviorId) continue;
      const used = Math.min(left, use.amount);
      left = clean(left - used);
      history.push({ key: log.id, ts: log.ts, kind: 'log', delta: -used, left, behaviorId: log.behaviorId });
    }
  };
  for (const change of own) {
    applyLogsBefore(change.ts);
    if (change.kind === 'use') {
      use = change;
      continue;
    }
    const before = left;
    left = clean(change.kind === 'set' || change.replaced ? change.amount : left + change.amount);
    history.push({ key: change.id, ts: change.ts, kind: change.kind, delta: clean(left - before), left });
  }
  applyLogsBefore(Number.POSITIVE_INFINITY);
  return { left, history };
}

export function getInventoryStock(
  item: InventoryItem,
  changes: readonly InventoryChange[],
  behaviorById: ReadonlyMap<string, BehaviorEntry>,
  now: number,
): InventoryStock {
  const { left, history } = replayInventory(item, changes, behaviorById);
  const logsPerDay = item.behaviorId ? getLogsPerDay(behaviorById.get(item.behaviorId), now) : undefined;
  const days = logsPerDay && item.perLog > 0 ? left / (item.perLog * logsPerDay) : undefined;
  // Used by a behavior with no recent logs: there is no pace, so only the last use counts as low.
  const low = days != null ? days <= item.lowAt : item.behaviorId ? left <= item.perLog : left <= item.lowAt;
  return { item, left, logsPerDay, days, low, history };
}

/** Low items first by how soon they run out, then the rest, then things that are only counted. */
export function sortStocks(stocks: readonly InventoryStock[]): InventoryStock[] {
  const group = (stock: InventoryStock) => (stock.low ? 0 : stock.item.behaviorId ? 1 : 2);
  // Among low items, a counted one has no days, so it waits behind those that do unless it is all gone.
  const soon = (stock: InventoryStock) => stock.days ?? (stock.left <= 0 ? 0 : Number.MAX_VALUE);
  return [...stocks].sort((a, b) => group(a) - group(b) || soon(a) - soon(b) || a.item.name.localeCompare(b.item.name));
}

/** Sorted stocks split under the headings of the Inventory list. Empty groups are left out. */
export function groupStocks(stocks: readonly InventoryStock[]): { title: string; stocks: InventoryStock[] }[] {
  return [
    { title: 'Running low', stocks: stocks.filter(stock => stock.low) },
    { title: 'Enough', stocks: stocks.filter(stock => !stock.low && stock.item.behaviorId) },
    { title: 'Just kept, not used up', stocks: stocks.filter(stock => !stock.low && !stock.item.behaviorId) },
  ].filter(group => group.stocks.length > 0);
}

export function getInventoryPlaces(items: readonly InventoryItem[]): string[] {
  return [...new Set(items.map(item => item.place).filter(Boolean))];
}

/** The amount left at which the item counts as low, for the tick on its bar. Undefined when it has no pace. */
export function getLowAmount({ item, logsPerDay }: InventoryStock): number | undefined {
  if (!item.behaviorId) return item.lowAt;
  return logsPerDay ? item.lowAt * item.perLog * logsPerDay : undefined;
}

export function getStockColor(stock: InventoryStock): string {
  if (!stock.low) return Colors.type.desirable;
  if (stock.left <= 0 || (stock.days != null && stock.days <= URGENT_DAYS)) return Colors.type.undesirable;
  return Colors.type.neutral;
}

/** Up to two decimals under 10, one above, no trailing zeros. */
export function formatAmount(value: number): string {
  const digits = Math.abs(value) < 10 ? 100 : 10;
  return String(Math.round(value * digits) / digits);
}

export function formatDays(days: number): string {
  const rounded = Math.round(days);
  if (rounded < 1) return 'Under a day';
  return `${rounded} ${rounded === 1 ? 'day' : 'days'}`;
}

/** "4 days", "6 left" or "None left": the short value at the right of a row. */
export function formatStock(stock: InventoryStock): string {
  if (stock.left <= 0) return 'None left';
  return stock.days != null ? formatDays(stock.days) : `${formatAmount(stock.left)} left`;
}

/** "8 of 100 g" */
export function formatStockAmount({ item, left }: InventoryStock): string {
  return `${formatAmount(left)} of ${formatAmount(item.full)} ${item.unit}`.trim();
}

/** Id of the Buy task for the item's current stock: one per restock, the same on every device. */
export function getBuyTaskId(item: InventoryItem, changes: readonly InventoryChange[]): string {
  const last = changes.reduce(
    (max, change) => (change.itemId === item.id && change.kind === 'restock' ? Math.max(max, change.ts) : max),
    item.createdAt,
  );
  return `buy-${item.id}-${last}`;
}

export function getBuyTaskTitle(item: InventoryItem): string {
  return `Buy ${item.name}`;
}

/** Whether the item has a Buy task that isn't done yet. */
export function hasOpenBuyTask(tasks: readonly TaskEntry[] | undefined, itemId: string): boolean {
  return (tasks ?? []).some(task => isOpenBuyTask(task, itemId));
}

export function isOpenBuyTask(task: TaskEntry, itemId: string): boolean {
  return task.inventoryItemId === itemId && !task.archived && task.completedDates.length === 0;
}

/** Items that just ran low and still need their Buy task. */
export function getMissingBuyTasks(
  stocks: readonly InventoryStock[],
  changes: readonly InventoryChange[],
  tasks: readonly Pick<TaskEntry, 'id'>[],
): { item: InventoryItem; taskId: string }[] {
  const taskIds = new Set(tasks.map(task => task.id));
  return stocks.flatMap(({ item, low }) => {
    if (!low || !item.buyTask) return [];
    const taskId = getBuyTaskId(item, changes);
    return taskId === item.lastBuyTaskId || taskIds.has(taskId) ? [] : [{ item, taskId }];
  });
}

export interface StockChart {
  from: number;
  to: number;
  past: { x: number; y: number }[];
  /** From now to when it runs out, or to the end of the chart. */
  ahead: { x: number; y: number }[];
  /** When it runs out, if that is inside the chart. */
  emptyAt?: number;
}

/** Amount left over the last weeks and at the current pace from here. Undefined when nothing uses the item. */
export function getStockChart(stock: InventoryStock, now: number): StockChart | undefined {
  const { days, history, left } = stock;
  if (days == null || history.length === 0) return undefined;
  const from = Math.max(now - PACE_DAYS * MS_PER_DAY, Math.min(history[0].ts, now - MS_PER_DAY));
  const aheadDays = Math.max(7, Math.min(PACE_DAYS, Math.ceil(days)));
  const to = now + aheadDays * MS_PER_DAY;
  const past: StockChart['past'] = [];
  let before: number | undefined;
  for (const entry of history) {
    if (entry.ts < from) {
      before = entry.left;
      continue;
    }
    if (past.length === 0 && before != null) past.push({ x: from, y: before });
    // A restock jumps straight up; uses slope down.
    if (entry.kind !== 'log' && past.length > 0) past.push({ x: entry.ts, y: past[past.length - 1].y });
    past.push({ x: entry.ts, y: entry.left });
  }
  if (past.length === 0) past.push({ x: from, y: before ?? left });
  past.push({ x: now, y: left });
  const emptyAt = now + days * MS_PER_DAY;
  const inside = emptyAt <= to;
  const end = inside ? { x: emptyAt, y: 0 } : { x: to, y: left * (1 - aheadDays / days) };
  return { from, to, past, ahead: [{ x: now, y: left }, end], emptyAt: inside ? emptyAt : undefined };
}

/** The next value of a − / + stepper: small steps for small amounts, bigger ones for bigger amounts. */
export function stepAmount(value: number, direction: 1 | -1): number {
  const at = direction > 0 ? value : value - 0.001;
  const step = at < 1 ? 0.25 : at < 10 ? 1 : at < 50 ? 5 : 10;
  return Math.max(0.25, clean(value + direction * step));
}

/** Cuts a straight line into dashes, for charts that only draw solid lines. */
export function getDashes([a, b]: readonly { x: number; y: number }[], count: number): { x: number; y: number }[][] {
  const at = (share: number) => ({ x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share });
  return Array.from({ length: count }, (_, i) => [at(i / count), at((i + 0.5) / count)]);
}

/** A typed amount: accepts a decimal comma. Undefined when it isn't a number of zero or more. */
export function parseAmount(text: string): number | undefined {
  const trimmed = text.trim().replace(',', '.');
  if (!trimmed) return undefined;
  const value = Number(trimmed);
  return Number.isFinite(value) && value >= 0 ? value : undefined;
}
