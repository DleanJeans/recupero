import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { Text, TextInput } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import { type DraftStep, parseStepDurationMs } from '../../../utils/recipe-step-utils';
import { RecipeStepText, type StepIngredient } from './recipe-step-text';
import { StepStopwatch } from './step-stopwatch';

interface RecipeStepRowProps {
  step: DraftStep;
  number: number;
  ingredients: StepIngredient[];
  /** Edit mode: the text is a text box and the row shows its tools. */
  editing: boolean;
  isFirst: boolean;
  isLast: boolean;
  onChange: (patch: Partial<DraftStep>) => void;
  onBlurText: () => void;
  onPickIngredients: () => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}

/** One step on a single row: tick box, number, text with ingredient pills, and a stopwatch. */
export function RecipeStepRow({
  step,
  number,
  ingredients,
  editing,
  isFirst,
  isLast,
  onChange,
  onBlurText,
  onPickIngredients,
  onMove,
  onRemove,
}: RecipeStepRowProps) {
  const done = step.done === true;
  const meanwhile = step.meanwhile === true && !isFirst;
  return (
    <View style={[styles.row, !isLast && styles.divider, meanwhile && styles.meanwhile]}>
      <View style={styles.main}>
        <Pressable
          onPress={() => onChange({ done: !done })}
          hitSlop={8}
          style={[styles.box, done && styles.boxOn]}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done }}
          accessibilityLabel={`Step ${number} done`}
        >
          {done && (
            <Ionicons
              name="checkmark"
              size={16}
              color="#111"
            />
          )}
        </Pressable>
        <Text style={styles.number}>{number}</Text>
        {editing ? (
          <TextInput
            style={styles.input}
            value={step.text}
            onChangeText={text => onChange({ text })}
            onBlur={onBlurText}
            multiline
            placeholder={`Step ${number}`}
            placeholderTextColor={Colors.text.faint}
          />
        ) : (
          <RecipeStepText
            text={step.text || `Step ${number}`}
            ingredients={ingredients}
            done={done}
            meanwhile={meanwhile}
          />
        )}
        {!editing && (
          <StepStopwatch
            stepId={step.id}
            targetMs={parseStepDurationMs(step.text)}
          />
        )}
      </View>
      {editing && (
        <View style={styles.tools}>
          <Pressable
            onPress={onPickIngredients}
            style={styles.ingredients}
            accessibilityRole="button"
            accessibilityLabel="Choose ingredients for this step"
          >
            <Ionicons
              name="nutrition-outline"
              size={14}
              color="#4ade80"
            />
            <Text
              style={styles.ingredientsText}
              numberOfLines={1}
            >
              {ingredients.length > 0 ? ingredients.map(item => item.name).join(', ') : 'Ingredients'}
            </Text>
          </Pressable>
          {!isFirst && (
            <Button
              variant="icon"
              style={styles.tight}
              onPress={() => onChange({ meanwhile: !step.meanwhile })}
              accessibilityLabel={meanwhile ? 'Do after the step above' : 'Do at the same time as the step above'}
            >
              <Ionicons
                name={meanwhile ? 'git-compare' : 'git-compare-outline'}
                size={19}
                color={meanwhile ? '#4ade80' : Colors.text.muted}
              />
            </Button>
          )}
          <Button
            variant="icon"
            style={styles.tight}
            onPress={() => onMove(-1)}
            disabled={isFirst}
            accessibilityLabel="Move step up"
          >
            <Ionicons
              name="chevron-up"
              size={19}
              color={Colors.text.muted}
            />
          </Button>
          <Button
            variant="icon"
            style={styles.tight}
            onPress={() => onMove(1)}
            disabled={isLast}
            accessibilityLabel="Move step down"
          >
            <Ionicons
              name="chevron-down"
              size={19}
              color={Colors.text.muted}
            />
          </Button>
          <Button
            variant="icon"
            style={styles.tight}
            onPress={onRemove}
            accessibilityLabel={`Remove step ${number}`}
          >
            <Ionicons
              name="close"
              size={19}
              color={Colors.text.muted}
            />
          </Button>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: 8, paddingHorizontal: 10, gap: 4 },
  divider: { borderBottomWidth: 1, borderBottomColor: Colors.border.default },
  meanwhile: { marginLeft: 22, borderLeftWidth: 3, borderLeftColor: '#4ade80', paddingLeft: 8 },
  main: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  box: {
    width: 22,
    height: 22,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: Colors.text.muted,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  boxOn: { backgroundColor: '#22c55e', borderColor: '#22c55e' },
  number: { color: Colors.text.faint, fontSize: 12, width: 14, marginTop: 3 },
  input: { flex: 1, color: Colors.text.primary, fontSize: 14, lineHeight: 20, padding: 0, minHeight: 22 },
  tools: { flexDirection: 'row', alignItems: 'center', paddingLeft: 52 },
  ingredients: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 30 },
  ingredientsText: { flex: 1, color: Colors.text.muted, fontSize: 12 },
  tight: { minWidth: 30, minHeight: 30, paddingHorizontal: 1 },
});
