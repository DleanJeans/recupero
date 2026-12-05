import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { Text, TextInput } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import type { DraftStep } from '../../../utils/recipe-step-utils';

interface RecipeStepCardProps {
  step: DraftStep;
  /** "1", "2"... shown before the text. */
  label: string;
  /** Names of the ingredients used in this step. */
  ingredientNames: string[];
  canMoveUp: boolean;
  canMoveDown: boolean;
  /** Only the steps after the first can run alongside the one above. */
  canMeanwhile: boolean;
  /** Undefined when there is nothing to time (no single ingredient and no base behavior). */
  onStartTimer?: () => void;
  onChange: (patch: Partial<DraftStep>) => void;
  onPickIngredients: () => void;
  /** Text field lost focus: a good moment to match ingredients from the text. */
  onBlurText?: () => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}

/** One recipe step: tick box, text, its ingredients, a timer, and ways to reorder or run it with the step above. */
export function RecipeStepCard({
  step,
  label,
  ingredientNames,
  canMoveUp,
  canMoveDown,
  canMeanwhile,
  onStartTimer,
  onChange,
  onPickIngredients,
  onBlurText,
  onMove,
  onRemove,
}: RecipeStepCardProps) {
  const done = step.done === true;
  return (
    <View style={[styles.card, done && styles.cardDone]}>
      <View style={styles.top}>
        <Pressable
          onPress={() => onChange({ done: !done })}
          hitSlop={8}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done }}
          accessibilityLabel={`Step ${label} done`}
        >
          <Ionicons
            name={done ? 'checkbox' : 'square-outline'}
            size={24}
            color={done ? '#4ade80' : Colors.text.muted}
          />
        </Pressable>
        <TextInput
          style={[styles.text, done && styles.textDone]}
          value={step.text}
          onChangeText={text => onChange({ text })}
          onBlur={onBlurText}
          multiline
          placeholder={`Step ${label}`}
          placeholderTextColor={Colors.text.faint}
        />
      </View>
      <Pressable
        onPress={onPickIngredients}
        style={styles.ingredients}
        accessibilityRole="button"
        accessibilityLabel="Choose ingredients for this step"
      >
        <Ionicons
          name="nutrition-outline"
          size={14}
          color={Colors.text.muted}
        />
        <Text
          style={styles.ingredientsText}
          numberOfLines={1}
        >
          {ingredientNames.length > 0 ? ingredientNames.join(', ') : 'Add ingredients'}
        </Text>
      </Pressable>
      <View style={styles.actions}>
        {onStartTimer && (
          <Button
            variant="icon"
            style={styles.tight}
            onPress={onStartTimer}
            accessibilityLabel={`Start timer for step ${label}`}
          >
            <Ionicons
              name="play-circle-outline"
              size={24}
              color="#4ade80"
            />
          </Button>
        )}
        {canMeanwhile && (
          <Button
            variant="icon"
            style={styles.tight}
            onPress={() => onChange({ meanwhile: !step.meanwhile })}
            accessibilityLabel={step.meanwhile ? 'Do after the step above' : 'Do at the same time as the step above'}
          >
            <Ionicons
              name={step.meanwhile ? 'git-compare' : 'git-compare-outline'}
              size={20}
              color={step.meanwhile ? '#4ade80' : Colors.text.muted}
            />
          </Button>
        )}
        <View style={styles.spacer} />
        <Button
          variant="icon"
          style={styles.tight}
          onPress={() => onMove(-1)}
          disabled={!canMoveUp}
          accessibilityLabel="Move step up"
        >
          <Ionicons
            name="chevron-up"
            size={20}
            color={canMoveUp ? Colors.text.muted : Colors.text.faint}
          />
        </Button>
        <Button
          variant="icon"
          style={styles.tight}
          onPress={() => onMove(1)}
          disabled={!canMoveDown}
          accessibilityLabel="Move step down"
        >
          <Ionicons
            name="chevron-down"
            size={20}
            color={canMoveDown ? Colors.text.muted : Colors.text.faint}
          />
        </Button>
        <Button
          variant="icon"
          style={styles.tight}
          onPress={onRemove}
          accessibilityLabel={`Remove step ${label}`}
        >
          <Ionicons
            name="close"
            size={20}
            color={Colors.text.muted}
          />
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 150,
    gap: 6,
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    padding: 10,
  },
  cardDone: { opacity: 0.6 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  text: { flex: 1, color: Colors.text.primary, fontSize: 14, lineHeight: 20, padding: 0, minHeight: 24 },
  textDone: { textDecorationLine: 'line-through', color: Colors.text.muted },
  ingredients: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  ingredientsText: { flex: 1, color: Colors.text.muted, fontSize: 12 },
  actions: { flexDirection: 'row', alignItems: 'center' },
  spacer: { flex: 1 },
  tight: { minWidth: 30, paddingHorizontal: 1 },
});
