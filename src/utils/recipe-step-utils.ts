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

/** A copy of the list with the item at `index` moved one place up (-1) or down (1). */
export function moveItem<T>(list: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) return list;
  const copy = [...list];
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy;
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

const DURATION_UNITS: Record<string, number> = { h: 3600, m: 60, s: 1 };

/**
 * The first time in a step's text, in ms, for its stopwatch target: "simmer 5-6 minutes" is 6:00 (the longer end of a
 * range), "1.5 h" is 1:30:00, "30 sec" is 0:30. Undefined when the text names no time.
 */
export function parseStepDurationMs(text: string): number | undefined {
  const match = text.match(
    /(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|to)\s*(\d+(?:[.,]\d+)?))?\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b/i,
  );
  if (!match) return undefined;
  const value = Number((match[2] ?? match[1]).replace(',', '.'));
  const seconds = DURATION_UNITS[match[3][0].toLowerCase()];
  return Number.isFinite(value) && value > 0 && seconds ? Math.round(value * seconds * 1000) : undefined;
}

/** A run of a step's text, marked with the ingredient it names (shown as a pill). */
export interface StepTextSegment {
  text: string;
  ingredientId?: string;
}

/**
 * Splits a step's text where it names its ingredients, so "Simmer shiitake for 5 min" with Raw Shiitake gives
 * ["Simmer ", "shiitake"(Raw Shiitake), " for 5 min"]. The longest run of words from the ingredient's name counts.
 */
export function splitStepText(text: string, ingredients: { id: string; name: string }[]): StepTextSegment[] {
  const marks: { start: number; end: number; id: string }[] = [];
  for (const ingredient of ingredients) {
    const words = getWords(ingredient.name).filter(word => word.length > 1 && !IGNORED_NAME_WORDS.has(word));
    if (words.length === 0) continue;
    const wordRe = /[\p{L}\p{N}]+/gu;
    const found: { start: number; end: number }[] = [];
    for (let m = wordRe.exec(text); m; m = wordRe.exec(text)) {
      const word = getWords(m[0])[0] ?? '';
      if (words.some(name => hasWord([word], name))) found.push({ start: m.index, end: m.index + m[0].length });
    }
    // Join words next to each other ("chicken breast") into one run; keep the longest run.
    let best: { start: number; end: number } | undefined;
    let run: { start: number; end: number } | undefined;
    for (const item of found) {
      run = run && /^\s+$/.test(text.slice(run.end, item.start)) ? { start: run.start, end: item.end } : { ...item };
      if (!best || run.end - run.start > best.end - best.start) best = run;
    }
    if (best && !marks.some(mark => best.start < mark.end && best.end > mark.start)) {
      marks.push({ ...best, id: ingredient.id });
    }
  }
  marks.sort((a, b) => a.start - b.start);
  const segments: StepTextSegment[] = [];
  let at = 0;
  for (const mark of marks) {
    if (mark.start > at) segments.push({ text: text.slice(at, mark.start) });
    segments.push({ text: text.slice(mark.start, mark.end), ingredientId: mark.id });
    at = mark.end;
  }
  if (at < text.length) segments.push({ text: text.slice(at) });
  return segments;
}
