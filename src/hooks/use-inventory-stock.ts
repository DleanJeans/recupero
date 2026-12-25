import { useMemo } from 'react';
import { useBehaviorStore } from '../store/behavior-store';
import { useInventoryStore } from '../store/inventory-store';
import type { InventoryStock } from '../types/inventory';
import { getInventoryStock, sortStocks } from '../utils/inventory-utils';

/** Every inventory item with what is left of it, soonest to run out first. */
export function useInventoryStock(): InventoryStock[] {
  const items = useInventoryStore(state => state.items);
  const changes = useInventoryStore(state => state.changes);
  const behaviors = useBehaviorStore(state => state.behaviors);
  return useMemo(() => {
    if (items.length === 0) return [];
    const now = Date.now();
    const behaviorById = new Map(behaviors.map(behavior => [behavior.id, behavior]));
    return sortStocks(items.map(item => getInventoryStock(item, changes, behaviorById, now)));
  }, [items, changes, behaviors]);
}

/** How many items run low, for the badge on Inventory. */
export function useLowStockCount(): number {
  return useInventoryStock().filter(stock => stock.low).length;
}
