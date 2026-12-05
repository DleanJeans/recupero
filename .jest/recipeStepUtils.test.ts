import {
  autoAssignIngredients,
  getStepTimerBehaviorId,
  groupRecipeSteps,
  matchStepIngredients,
  moveItem,
  parseStepsText,
  toSavedRecipe,
} from '../src/utils/recipe-step-utils';

let n = 0;
const id = () => `s${++n}`;

describe('recipe step utils', () => {
  it('parses numbered lines into steps', () => {
    const steps = parseStepsText('1. Chop onion\n2) Fry\n\n  3: Serve\nPlain', id);
    expect(steps.map(s => s.text)).toEqual(['Chop onion', 'Fry', 'Serve', 'Plain']);
  });

  it('groups meanwhile steps with the one above', () => {
    const groups = groupRecipeSteps([
      { id: 'a', text: 'a', meanwhile: true },
      { id: 'b', text: 'b' },
      { id: 'c', text: 'c', meanwhile: true },
    ]);
    expect(groups.map(g => g.map(s => s.id))).toEqual([['a'], ['b', 'c']]);
  });

  it('moves items within bounds', () => {
    expect(moveItem([1, 2, 3], 0, 1)).toEqual([2, 1, 3]);
    expect(moveItem([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
  });

  it('times the only ingredient, else the base behavior', () => {
    expect(getStepTimerBehaviorId({ id: 'a', text: '', ingredientIds: ['x'] }, ['x', 'y'], 'base')).toBe('x');
    expect(getStepTimerBehaviorId({ id: 'a', text: '', ingredientIds: ['x', 'y'] }, ['x', 'y'], 'base')).toBe('base');
    expect(getStepTimerBehaviorId({ id: 'a', text: '', ingredientIds: ['gone'] }, ['x'], undefined)).toBeUndefined();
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
});
