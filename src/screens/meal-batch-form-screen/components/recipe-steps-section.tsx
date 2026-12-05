import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import { autoAssignIngredients, type DraftStep, moveItem } from '../../../utils/recipe-step-utils';
import { RecipeStepRow } from './recipe-step-row';
import type { StepIngredient } from './recipe-step-text';
import { StepIngredientsModal } from './step-ingredients-modal';

interface RecipeStepsSectionProps {
  steps: DraftStep[];
  onChangeSteps: (steps: DraftStep[]) => void;
  /** The meal's ingredients, in list order. */
  ingredients: StepIngredient[];
  editing: boolean;
}

/** The recipe as a checklist, one row per step. "Meanwhile" steps are indented under the step above. */
export function RecipeStepsSection({ steps, onChangeSteps, ingredients, editing }: RecipeStepsSectionProps) {
  const [pickingId, setPickingId] = useState<string | undefined>();
  const picking = steps.find(step => step.id === pickingId);
  const update = (id: string, patch: Partial<DraftStep>) =>
    onChangeSteps(steps.map(step => (step.id === id ? { ...step, ...patch } : step)));

  return (
    <>
      {steps.length === 0 && (
        <Text style={styles.empty}>
          No steps yet. Tap + Step, then write each step. Name an ingredient in the text to link it.
        </Text>
      )}
      {steps.map((step, index) => (
        <RecipeStepRow
          key={step.id}
          step={step}
          number={index + 1}
          ingredients={ingredients.filter(item => step.ingredientIds?.includes(item.id))}
          editing={editing}
          isFirst={index === 0}
          isLast={index === steps.length - 1}
          onChange={patch => update(step.id, patch)}
          onBlurText={() => onChangeSteps(autoAssignIngredients(steps, ingredients))}
          onPickIngredients={() => setPickingId(step.id)}
          onMove={direction => onChangeSteps(moveItem(steps, index, direction))}
          onRemove={() => onChangeSteps(steps.filter(item => item.id !== step.id))}
        />
      ))}
      <StepIngredientsModal
        visible={picking != null}
        options={ingredients}
        selectedIds={picking?.ingredientIds ?? []}
        onConfirm={ids => {
          if (picking) update(picking.id, { ingredientIds: ids });
          setPickingId(undefined);
        }}
        onClose={() => setPickingId(undefined)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  empty: { color: Colors.text.faint, fontSize: 13, padding: 12, lineHeight: 18 },
});
