import { useBehaviorStore } from '../store/behavior-store';
import { useInventoryStore } from '../store/inventory-store';
import { useSettingsStore } from '../store/settings-store';
import type { RootStackParamList } from '../types/navigation';
import type { TaskEntry } from '../types/task';
import { toDateString } from './date-utils';
import { isOpenBuyTask } from './inventory-utils';

interface RestockNavigation {
  navigate: (screen: 'InventoryItem', params: RootStackParamList['InventoryItem']) => void;
}

const getToday = () => toDateString(new Date(), useSettingsStore.getState().dayCutoffHour);

function getOpenBuyTasks(itemId: string): TaskEntry[] {
  return (useBehaviorStore.getState().tasks ?? []).filter(task => isOpenBuyTask(task, itemId));
}

/** Ticks the item's open Buy tasks. Returns a function that unticks them again. */
export function finishBuyTasks(itemId: string): () => void {
  const today = getToday();
  const taskIds = getOpenBuyTasks(itemId).map(task => task.id);
  for (const id of taskIds) useBehaviorStore.getState().toggleTaskCompletion(id, today);
  return () => {
    for (const id of taskIds) {
      const task = useBehaviorStore.getState().tasks.find(candidate => candidate.id === id);
      if (task?.completedDates.includes(today)) useBehaviorStore.getState().toggleTaskCompletion(id, today);
    }
  };
}

/** Restocks an item and finishes its Buy task. Returns a function that undoes both. */
export function restockItem(itemId: string, amount: number, replaced: boolean): () => void {
  const changeId = useInventoryStore.getState().restock(itemId, amount, replaced);
  const undoTasks = finishBuyTasks(itemId);
  return () => {
    useInventoryStore.getState().removeChange(changeId);
    undoTasks();
  };
}

/** Deletes an item and its open Buy tasks. Finished ones stay in Done. */
export function deleteInventoryItem(itemId: string): void {
  for (const task of getOpenBuyTasks(itemId)) useBehaviorStore.getState().removeTask(task.id);
  useInventoryStore.getState().removeItem(itemId);
}

/** Ticking a Buy task opens its item's restock sheet instead. False when the task isn't one, or its item is gone. */
export function openRestockForTask(task: TaskEntry, navigation: RestockNavigation): boolean {
  const itemId = task.inventoryItemId;
  if (!itemId || !useInventoryStore.getState().items.some(item => item.id === itemId)) return false;
  navigation.navigate('InventoryItem', { itemId, restock: true });
  return true;
}
