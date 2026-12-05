import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import type { IconValue } from '../../../utils/icon-utils';
import { splitStepText } from '../../../utils/recipe-step-utils';

export interface StepIngredient {
  id: string;
  name: string;
  icon?: IconValue;
}

interface RecipeStepTextProps {
  text: string;
  /** The step's ingredients: named ones become pills in the text, the rest are added as pills at the end. */
  ingredients: StepIngredient[];
  done: boolean;
  meanwhile: boolean;
}

function Pill({ ingredient, label }: { ingredient: StepIngredient; label: string }) {
  return (
    <View style={styles.pill}>
      <AppIcon
        value={ingredient.icon}
        size={12}
        fallback="🍽️"
      />
      <Text style={styles.pillText}>{label}</Text>
    </View>
  );
}

/** A step's text with its ingredients shown as small pills where the text names them. */
export function RecipeStepText({ text, ingredients, done, meanwhile }: RecipeStepTextProps) {
  const segments = splitStepText(text, ingredients);
  const named = new Set(segments.flatMap(segment => (segment.ingredientId ? [segment.ingredientId] : [])));
  const extra = ingredients.filter(ingredient => !named.has(ingredient.id));
  return (
    <Text style={[styles.text, done && styles.done]}>
      {meanwhile ? <Text style={styles.tag}>meanwhile </Text> : null}
      {segments.map((segment, index) => {
        const ingredient = segment.ingredientId
          ? ingredients.find(item => item.id === segment.ingredientId)
          : undefined;
        return ingredient ? (
          <Pill
            key={`${index}-${segment.text}`}
            ingredient={ingredient}
            label={segment.text}
          />
        ) : (
          <Text key={`${index}-${segment.text}`}>{segment.text}</Text>
        );
      })}
      {extra.map(ingredient => (
        <Text key={ingredient.id}>
          {' '}
          <Pill
            ingredient={ingredient}
            label={ingredient.name}
          />
        </Text>
      ))}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { flex: 1, color: Colors.text.primary, fontSize: 14, lineHeight: 21 },
  done: { textDecorationLine: 'line-through', color: Colors.text.muted },
  tag: { color: '#4ade80', fontSize: 11, fontWeight: '700' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#1f3d2b',
    borderRadius: 6,
    paddingHorizontal: 5,
    transform: [{ translateY: 3 }],
  },
  pillText: { color: '#c9f7da', fontSize: 13, lineHeight: 18 },
});
