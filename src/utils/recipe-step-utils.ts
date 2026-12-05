import type { MealBatch, RecipeStep } from '../types/behavior';

/** A step while cooking: also remembers whether it was ticked off. */
export type DraftStep = RecipeStep & { done?: boolean };

/** Turns "1. Chop onion" lines into steps, dropping the leading number. Empty lines are skipped. */
export function parseStepsText(text: string, makeId: () => string): RecipeStep[] {
  return text
    .split('\n')
    .map(line => line.replace(/^\s*(?:step\s*)?\d+\s*[.):-]\s*/i, '').trim())
    .filter(line => line.length > 0)
    .map(line => ({ id: makeId(), text: line }));
}

/** The steps of a batch, including ones saved before steps existed as text. */
export function getRecipeSteps(batch: MealBatch | undefined, makeId: () => string): RecipeStep[] {
  if (!batch) return [];
  if (batch.recipe) return batch.recipe;
  return batch.steps ? parseStepsText(batch.steps, makeId) : [];
}

/** Rows of steps shown side by side: a "meanwhile" step joins the step above it. The first step never joins. */
export function groupRecipeSteps<T extends RecipeStep>(steps: T[]): T[][] {
  const groups: T[][] = [];
  for (const step of steps) {
    const last = groups[groups.length - 1];
    if (step.meanwhile && last) last.push(step);
    else groups.push([step]);
  }
  return groups;
}

/** A copy of the list with the item at `index` moved one place up (-1) or down (1). */
export function moveItem<T>(list: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) return list;
  const copy = [...list];
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy;
}

/** Which behaviour a step's timer runs on: its only ingredient, else the meal's base behaviour (if any). */
export function getStepTimerBehaviorId(
  step: RecipeStep,
  availableIngredientIds: string[],
  baseBehaviorId: string | undefined,
): string | undefined {
  const used = (step.ingredientIds ?? []).filter(id => availableIngredientIds.includes(id));
  return used.length === 1 ? used[0] : baseBehaviorId;
}

/** Steps as they are saved: no empty steps, no ticks, no ingredients that are gone, and no "meanwhile" on the first. */
export function toSavedRecipe(steps: DraftStep[], availableIngredientIds: string[]): RecipeStep[] {
  return steps
    .filter(step => step.text.trim().length > 0)
    .map((step, index) => {
      const ingredientIds = (step.ingredientIds ?? []).filter(id => availableIngredientIds.includes(id));
      return {
        id: step.id,
        text: step.text.trim(),
        ...(ingredientIds.length > 0 ? { ingredientIds } : {}),
        ...(step.meanwhile && index > 0 ? { meanwhile: true } : {}),
      };
    });
}

const IGNORED_NAME_WORDS = new Set(['raw', 'fresh', 'dried', 'dry', 'cooked', 'the', 'and', 'with', 'of', 'in', 'a']);

function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function getWords(text: string): string[] {
  return normalizeText(text).match(/[a-z0-9]+/g) ?? [];
}

/** Whether `word` is in the text's words, allowing a plural ("egg" matches "eggs"). */
function hasWord(textWords: string[], word: string): boolean {
  return textWords.some(
    candidate =>
      candidate === word ||
      candidate === `${word}s` ||
      candidate === `${word}es` ||
      (word.length > 3 && word.endsWith('s') && candidate === word.slice(0, -1)),
  );
}

/**
 * Ingredients a step's text talks about. An ingredient matches when all the meaningful words of its name are in the
 * text ("chicken breast"), or when one of its words is in the text and no other ingredient has that word ("rice").
 */
export function matchStepIngredients(text: string, ingredients: { id: string; name: string }[]): string[] {
  const textWords = getWords(text);
  if (textWords.length === 0) return [];
  const nameWords = ingredients.map(item => ({
    id: item.id,
    words: getWords(item.name).filter(word => word.length > 1 && !IGNORED_NAME_WORDS.has(word)),
  }));
  return nameWords
    .filter(({ id, words }) => {
      if (words.length === 0) return false;
      if (words.every(word => hasWord(textWords, word))) return true;
      return words.some(
        word =>
          hasWord(textWords, word) &&
          word.length > 2 &&
          !nameWords.some(other => other.id !== id && other.words.includes(word)),
      );
    })
    .map(({ id }) => id);
}

/** Adds the ingredients found in each step's text to the ones already chosen (never removes any). */
export function autoAssignIngredients<T extends RecipeStep>(
  steps: T[],
  ingredients: { id: string; name: string }[],
): T[] {
  return steps.map(step => {
    const found = matchStepIngredients(step.text, ingredients).filter(id => !step.ingredientIds?.includes(id));
    return found.length > 0 ? { ...step, ingredientIds: [...(step.ingredientIds ?? []), ...found] } : step;
  });
}
