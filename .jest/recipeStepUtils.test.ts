import {
  autoAssignIngredients,
  matchStepIngredients,
  moveItem,
  parseStepDurationMs,
  parseStepsText,
  splitStepText,
  toSavedRecipe,
} from '../src/utils/recipe-step-utils';

let n = 0;
const id = () => `s${++n}`;

describe('recipe step utils', () => {
  it('parses numbered lines into steps', () => {
    const steps = parseStepsText('1. Chop onion\n2) Fry\n\n  3: Serve\nPlain', id);
    expect(steps.map(s => s.text)).toEqual(['Chop onion', 'Fry', 'Serve', 'Plain']);
  });

  it('moves items within bounds', () => {
    expect(moveItem([1, 2, 3], 0, 1)).toEqual([2, 1, 3]);
    expect(moveItem([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
  });

  it('saves without ticks, empty steps and missing ingredients', () => {
    const saved = toSavedRecipe(
      [
        { id: 'a', text: ' one ', done: true, meanwhile: true, ingredientIds: ['x', 'gone'] },
        { id: 'b', text: '  ' },
        { id: 'c', text: 'two', meanwhile: true },
      ],
      ['x'],
    );
    expect(saved).toEqual([
      { id: 'a', text: 'one', ingredientIds: ['x'] },
      { id: 'c', text: 'two', meanwhile: true },
    ]);
  });

  it('matches ingredients from step text', () => {
    const items = [
      { id: 'cb', name: 'Chicken Breast' },
      { id: 'ct', name: 'Chicken Thigh' },
      { id: 'rice', name: 'Rice (raw)' },
      { id: 'egg', name: 'Egg' },
    ];
    expect(matchStepIngredients('Slice the chicken breast thin', items)).toEqual(['cb']);
    expect(matchStepIngredients('Season the chicken', items)).toEqual([]);
    expect(matchStepIngredients('Boil the rice, crack 2 eggs', items)).toEqual(['rice', 'egg']);
  });

  it('auto-assign keeps chosen ingredients', () => {
    const out = autoAssignIngredients(
      [{ id: 'a', text: 'Cook rice', ingredientIds: ['egg'] }],
      [
        { id: 'rice', name: 'Rice' },
        { id: 'egg', name: 'Egg' },
      ],
    );
    expect(out[0].ingredientIds).toEqual(['egg', 'rice']);
  });

  it('reads the time in a step', () => {
    expect(parseStepDurationMs('Simmer shiitake for 5-6 minutes')).toBe(6 * 60000);
    expect(parseStepDurationMs('keep 10-12 min or 15-18 min')).toBe(12 * 60000);
    expect(parseStepDurationMs('Rest 30 sec')).toBe(30000);
    expect(parseStepDurationMs('Bake 1.5 h')).toBe(90 * 60000);
    expect(parseStepDurationMs('Add 2 eggs')).toBeUndefined();
  });

  it('splits step text at named ingredients', () => {
    const parts = splitStepText('Simmer shiitake and chicken breast', [
      { id: 'sh', name: 'Raw Shiitake' },
      { id: 'cb', name: 'Chicken Breast' },
    ]);
    expect(parts).toEqual([
      { text: 'Simmer ' },
      { text: 'shiitake', ingredientId: 'sh' },
      { text: ' and ' },
      { text: 'chicken breast', ingredientId: 'cb' },
    ]);
    expect(splitStepText('Add green onions', [{ id: 'sh', name: 'Raw Shiitake' }])).toEqual([
      { text: 'Add green onions' },
    ]);
  });
});
