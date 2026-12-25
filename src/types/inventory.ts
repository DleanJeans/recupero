/** Something kept at home: a supply that logs of a behavior use up, or a thing that is only counted. */
export interface InventoryItem {
  id: string;
  name: string;
  /** Any icon value (emoji, mix, stack or image, see icon-utils). */
  emoji: string;
  /** Where it is, free text, e.g. "Bathroom". */
  place: string;
  /** What amounts are counted in, e.g. "g", "pills". */
  unit: string;
  /** Amount in one full pack; a restock adds this much per pack. */
  full: number;
  /** Behavior whose logs use it up. Undefined = only counted by hand. */
  behaviorId?: string;
  /** Amount one log of the behavior uses. */
  perLog: number;
  /** Runs low at this many days left (used by a behavior), or this amount left (only counted). */
  lowAt: number;
  /** Adds a Buy task to the Shopping list once it runs low. */
  buyTask: boolean;
  /** Key of the last low spell that got its Buy task, so a deleted one doesn't come back (see getBuyTaskId). */
  lastBuyTaskId?: string;
  createdAt: number;
}

/**
 * What happened to an item, besides the logs that use it:
 * - set: counted by hand, `amount` is what was left
 * - restock: `amount` was added; `replaced` = the old one was gone first
 * - use: from here on each log of `behaviorId` uses `amount` (no behavior = nothing uses it)
 * What is left is replayed from these and the behavior's logs, so editing or deleting a log corrects it by itself.
 */
export interface InventoryChange {
  id: string;
  itemId: string;
  ts: number;
  kind: 'set' | 'restock' | 'use';
  amount: number;
  replaced?: true;
  behaviorId?: string;
}

/** One line of an item's history. */
export interface InventoryHistoryEntry {
  key: string;
  ts: number;
  kind: 'set' | 'restock' | 'log';
  /** How much it changed by; negative when used. */
  delta: number;
  /** Left right after it. */
  left: number;
  behaviorId?: string;
}

export interface InventoryStock {
  item: InventoryItem;
  left: number;
  /** Logs a day of the behavior that uses it, over the last weeks. Undefined = not known. */
  logsPerDay?: number;
  /** Days until it runs out at that pace. Undefined = not known, or nothing uses it. */
  days?: number;
  low: boolean;
  /** Oldest first. */
  history: InventoryHistoryEntry[];
}
