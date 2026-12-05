import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { v4 as uuidv4 } from 'uuid';
import { AppIcon } from '../../../components/app-icon';
import { Button } from '../../../components/button';
import { CueSectionLabel } from '../../../components/cues/cue-section-label';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import {
  autoAssignIngredients,
  type DraftStep,
  getStepTimerBehaviorId,
  groupRecipeSteps,
  moveItem,
} from '../../../utils/recipe-step-utils';
import { RecipeStepCard } from './recipe-step-card';
import { StepIngredientsModal } from './step-ingredients-modal';

interface RecipeStepsSectionProps {
  steps: DraftStep[];
  onChangeSteps: (steps: DraftStep[]) => void;
  /** The meal's ingredients, in list order. */
  ingredients: { id: string; name: string; icon?: React.ComponentProps<typeof AppIcon>['value'] }[];
  baseBehaviorId?: string;
  /** Starts a timer on a behavior, with the step text as its note. */
  onStartTimer: (behaviorId: string, note: string) => void;
}

/** The recipe as a checklist. Steps marked "meanwhile" sit beside the step above in a second column. */
export function RecipeStepsSection({
  steps,
  onChangeSteps,
  ingredients,
  baseBehaviorId,
  onStartTimer,
}: RecipeStepsSectionProps) {
  const [pickingId, setPickingId] = useState<string | undefined>();
  const ingredientIds = ingredients.map(item => item.id);
  const picking = steps.find(step => step.id === pickingId);
  const update = (id: string, patch: Partial<DraftStep>) =>
    onChangeSteps(steps.map(step => (step.id === id ? { ...step, ...patch } : step)));
  const numbers = new Map(steps.map((step, index) => [step.id, String(index + 1)]));

  return (
    <View style={styles.section}>
      <CueSectionLabel>Recipe steps</CueSectionLabel>
      {steps.length === 0 && (
        <Text style={styles.hint}>
          Write each step, tick them off while cooking, and start a timer on the step. Use the two-arrows button to do a
          step at the same time as the one above.
        </Text>
      )}
      {groupRecipeSteps(steps).map(group => (
        <View
          key={group[0].id}
          style={styles.group}
        >
          {group.map(step => {
            const index = steps.findIndex(item => item.id === step.id);
            const timerId = getStepTimerBehaviorId(step, ingredientIds, baseBehaviorId);
            return (
              <RecipeStepCard
                key={step.id}
                step={step}
                label={numbers.get(step.id) ?? ''}
                ingredientNames={ingredients
                  .filter(item => step.ingredientIds?.includes(item.id))
                  .map(item => item.name)}
                canMoveUp={index > 0}
                canMoveDown={index < steps.length - 1}
                canMeanwhile={index > 0}
                onStartTimer={timerId ? () => onStartTimer(timerId, step.text.trim()) : undefined}
                onChange={patch => update(step.id, patch)}
                onBlurText={() => onChangeSteps(autoAssignIngredients(steps, ingredients))}
                onPickIngredients={() => setPickingId(step.id)}
                onMove={direction => onChangeSteps(moveItem(steps, index, direction))}
                onRemove={() => onChangeSteps(steps.filter(item => item.id !== step.id))}
              />
            );
          })}
        </View>
      ))}
      <Button
        onPress={() => onChangeSteps([...steps, { id: uuidv4(), text: '' }])}
        accessibilityLabel="Add step"
      >
        + Step
      </Button>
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
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 9 },
  group: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hint: { color: Colors.text.faint, fontSize: 12, lineHeight: 17 },
});
