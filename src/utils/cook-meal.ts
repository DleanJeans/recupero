import { Alert } from 'react-native';
import { v4 as uuidv4 } from 'uuid';
import { useMealBatchDraftStore } from '../store/meal-batch-draft-store';
import type { MealRecipeIngredient } from '../types/behavior';

interface CookMealInput {
  /** The meal's behaviour, which the pot is cooked as. */
  mealId?: string;
  name: string;
  icon?: unknown;
  ingredients: MealRecipeIngredient[];
  portions?: number;
}

/** Fills Cook a meal with a quick meal's ingredients, then `open`s it. Asks first when another meal is half typed. */
export function startCookingMeal(input: CookMealInput, open: () => void): void {
  const { draft, setDraft } = useMealBatchDraftStore.getState();
  const start = () => {
    setDraft({
      name: input.name,
      emoji: typeof input.icon === 'string' ? input.icon : '🍲',
      rows: input.ingredients.map(({ behaviorId, amount }) => ({
        key: uuidv4(),
        behaviorId,
        amountText: String(amount),
      })),
      cookedText: '',
      cookedEdited: false,
      portionsText: input.portions ? String(input.portions) : '',
      baseBehaviorId: input.mealId,
    });
    open();
  };
  if (draft.rows.length === 0 && !draft.name.trim()) {
    start();
    return;
  }
  Alert.alert(
    'Replace the meal you are cooking?',
    `${draft.name.trim() || 'A meal'} is not finished yet in Cook a meal.`,
    [
      { text: 'Keep it', style: 'cancel', onPress: open },
      { text: 'Replace', style: 'destructive', onPress: start },
    ],
  );
}
