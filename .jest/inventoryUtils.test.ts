import type { BehaviorEntry } from '../src/types/behavior';
import type { InventoryChange, InventoryItem } from '../src/types/inventory';
import type { TaskEntry } from '../src/types/task';
import {
  formatDays,
  formatStock,
  getBuyTaskId,
  getInventoryStock,
  getLogsPerDay,
  getMissingBuyTasks,
  getStockChart,
  groupStocks,
  parseAmount,
  replayInventory,
  sortStocks,
  stepAmount,
} from '../src/utils/inventory-utils';

const DAY = 86_400_000;
const NOW = new Date(2026, 11, 25, 12).getTime();

const item = (patch: Partial<InventoryItem> = {}): InventoryItem => ({
  id: 'paste',
  name: 'Toothpaste',
  emoji: '🪥',
  place: 'Bathroom',
  unit: 'g',
  full: 100,
  behaviorId: 'brush',
  perLog: 1,
  lowAt: 7,
  buyTask: true,
  createdAt: NOW - 30 * DAY,
  ...patch,
});
const behavior = (daysAgo: number[]): BehaviorEntry =>
  ({
    id: 'brush',
    name: 'Brush teeth',
    logs: daysAgo.map((days, i) => ({ id: `log-${i}`, timestamp: NOW - days * DAY })),
  }) as unknown as BehaviorEntry;
const by = (entry: BehaviorEntry) => new Map([[entry.id, entry]]);
const change = (patch: Partial<InventoryChange>): InventoryChange => ({
  id: `c-${patch.kind}-${patch.ts}`,
  itemId: 'paste',
  ts: NOW - 30 * DAY,
  kind: 'set',
  amount: 0,
  ...patch,
});
const start = [change({ kind: 'set', amount: 50 }), change({ kind: 'use', amount: 1, behaviorId: 'brush' })];

describe('replayInventory', () => {
  it('uses up the item with each log after it was added', () => {
    expect(replayInventory(item(), start, by(behavior([40, 3, 2, 1]))).left).toBe(47);
  });

  it('gives the amount back when a log is deleted', () => {
    expect(replayInventory(item(), start, by(behavior([3]))).left).toBe(49);
  });

  it('adds a restock, or replaces what was left', () => {
    const logs = by(behavior([5, 1]));
    const add = change({ kind: 'restock', amount: 100, ts: NOW - 2 * DAY });
    expect(replayInventory(item(), [...start, add], logs).left).toBe(148);
    expect(replayInventory(item(), [...start, { ...add, replaced: true }], logs).left).toBe(99);
  });

  it('keeps the old amount per log for logs before it changed', () => {
    const more = change({ kind: 'use', amount: 5, behaviorId: 'brush', ts: NOW - 2 * DAY });
    expect(replayInventory(item(), [...start, more], by(behavior([5, 1]))).left).toBe(44);
  });

  it('never goes below zero', () => {
    const few = [change({ amount: 1 }), start[1]];
    const { left, history } = replayInventory(item(), few, by(behavior([3, 2, 1])));
    expect(left).toBe(0);
    expect(history.map(entry => entry.delta)).toEqual([1, -1, -0, -0]);
  });
});

describe('getInventoryStock', () => {
  it('works out the days left from the pace of the last weeks', () => {
    const logs = behavior(Array.from({ length: 30 }, (_, i) => i + 0.5));
    expect(getLogsPerDay(logs, NOW)).toBeCloseTo(1, 1);
    const stock = getInventoryStock(item(), start, by(logs), NOW);
    expect(stock.left).toBe(20);
    expect(Math.round(stock.days ?? 0)).toBe(20);
    expect(stock.low).toBe(false);
    expect(formatStock(stock)).toBe('20 days');
  });

  it('counts one early log as weekly, not daily', () => {
    expect(getLogsPerDay(behavior([0.1]), NOW)).toBeCloseTo(1 / 7);
  });

  it('compares a thing nothing uses with an amount', () => {
    const bulbs = item({ behaviorId: undefined, perLog: 0, lowAt: 1 });
    const count = (amount: number) => getInventoryStock(bulbs, [change({ amount })], new Map(), NOW);
    expect(count(2).low).toBe(false);
    expect(count(1).low).toBe(true);
    expect(formatStock(count(0))).toBe('None left');
  });

  it('sorts and groups the soonest to run out first', () => {
    const logs = by(behavior(Array.from({ length: 30 }, (_, i) => i + 0.5)));
    const make = (id: string, amount: number) =>
      getInventoryStock(
        item({ id, name: id }),
        start.map(entry => ({ ...entry, itemId: id, amount: entry.kind === 'set' ? amount : 1 })),
        logs,
        NOW,
      );
    const sorted = sortStocks([make('lots', 90), make('soon', 32), make('low', 35)]);
    expect(sorted.map(stock => stock.item.id)).toEqual(['soon', 'low', 'lots']);
    expect(groupStocks(sorted).map(group => [group.title, group.stocks.length])).toEqual([
      ['Running low', 2],
      ['Enough', 1],
    ]);
  });
});

describe('Buy tasks', () => {
  const low = getInventoryStock(item(), [change({ amount: 1 }), start[1]], by(behavior([1])), NOW);

  it('adds one per restock, even after it was deleted', () => {
    const [missing] = getMissingBuyTasks([low], start, []);
    expect(missing.taskId).toBe(getBuyTaskId(item(), start));
    expect(getMissingBuyTasks([low], start, [{ id: missing.taskId } as TaskEntry])).toEqual([]);
    const marked = { ...low, item: item({ lastBuyTaskId: missing.taskId }) };
    expect(getMissingBuyTasks([marked], start, [])).toEqual([]);
    const restocked = [...start, change({ kind: 'restock', amount: 1, ts: NOW })];
    expect(getMissingBuyTasks([marked], restocked, [])).toHaveLength(1);
  });

  it('adds none when the item is turned off or not low', () => {
    expect(getMissingBuyTasks([{ ...low, item: item({ buyTask: false }) }], start, [])).toEqual([]);
    expect(getMissingBuyTasks([{ ...low, low: false }], start, [])).toEqual([]);
  });
});

it('draws the stock until it runs out', () => {
  const logs = by(behavior(Array.from({ length: 30 }, (_, i) => i + 0.5)));
  const stock = getInventoryStock(item(), start, logs, NOW);
  const chart = getStockChart(stock, NOW);
  expect(chart?.past.at(-1)).toEqual({ x: NOW, y: 20 });
  expect(chart?.ahead[1].y).toBe(0);
  expect(chart?.emptyAt).toBeGreaterThan(NOW + 19 * DAY);
});

it('reads and steps amounts', () => {
  expect(parseAmount('1,5')).toBe(1.5);
  expect(parseAmount('')).toBeUndefined();
  expect(parseAmount('-2')).toBeUndefined();
  expect(stepAmount(1, 1)).toBe(2);
  expect(stepAmount(1, -1)).toBe(0.75);
  expect(stepAmount(0.25, -1)).toBe(0.25);
  expect(stepAmount(10, -1)).toBe(9);
  expect(stepAmount(10, 1)).toBe(15);
  expect(formatDays(0.2)).toBe('Under a day');
  expect(formatDays(1)).toBe('1 day');
});
