import { useMemo } from 'react';
import { useBehaviorStore } from '../store/behavior-store';
import { useNeedsStore } from '../store/needs-store';
import type { BehaviorEntry } from '../types/behavior';
import { isArchived } from '../utils/archive-utils';
import { getDailyBurn } from '../utils/calorie-balance-utils';
import { getFoodCoverage, getFridgeItems, getLeftById, isStockableFood } from '../utils/fridge-utils';
import { getMacroFields } from '../utils/meal-utils';

/** Food at home, the quick meals, and how long the food lasts against the daily goals. */
export function useFridge() {
  const behaviors = useBehaviorStore(state => state.behaviors);
  const categories = useBehaviorStore(state => state.categories);
  const profile = useNeedsStore(state => state.energyProfile);
  return useMemo(() => {
    const items = getFridgeItems(behaviors, categories);
    const foods = behaviors.filter(behavior => isStockableFood(behavior, categories));
    const shown: BehaviorEntry[] = items.length > 0 ? items.map(item => item.behavior) : foods;
    const fields = getMacroFields(shown, categories);
    return {
      behaviors,
      categories,
      items,
      foods,
      fields,
      leftById: getLeftById(items),
      meals: behaviors.filter(behavior => behavior.meal && !isArchived(behavior)),
      coverage: getFoodCoverage(items, fields, categories, profile ? getDailyBurn(profile) : undefined),
    };
  }, [behaviors, categories, profile]);
}
