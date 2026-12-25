import { useEffect } from 'react';
import { useBehaviorStore } from '../store/behavior-store';
import { useInventoryStore } from '../store/inventory-store';
import { useSettingsStore } from '../store/settings-store';
import { toDateString } from '../utils/date-utils';
import { getBuyTaskTitle, getMissingBuyTasks } from '../utils/inventory-utils';
import { useInventoryStock } from './use-inventory-stock';

/** Adds a "Buy ..." task to the Shopping list when an item runs low, once per restock. Mounted once in App. */
export function useInventoryBuyTasks(storesReady: boolean) {
  const stocks = useInventoryStock();

  useEffect(() => {
    if (!storesReady || !stocks.some(stock => stock.low)) return;
    const { tasks, addTask } = useBehaviorStore.getState();
    const missing = getMissingBuyTasks(stocks, useInventoryStore.getState().changes, tasks ?? []);
    if (missing.length === 0) return;
    const today = toDateString(new Date(), useSettingsStore.getState().dayCutoffHour);
    for (const { item, taskId } of missing) {
      addTask({
        id: taskId,
        title: getBuyTaskTitle(item),
        scheduledDate: today,
        stars: 0,
        source: 'oneOff',
        list: 'shopping',
        icon: item.emoji,
        inventoryItemId: item.id,
      });
    }
    useInventoryStore.getState().markBuyTasks(Object.fromEntries(missing.map(({ item, taskId }) => [item.id, taskId])));
  }, [storesReady, stocks]);
}
