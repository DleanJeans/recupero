import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { Text } from '../../../components/text';
import type { BehaviorEntry, Category } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { formatFoodAmount } from '../../../utils/fridge-utils';
import { formatMacroLine } from '../../../utils/meal-batch-utils';
import {
  getMacroFields,
  getMealTimes,
  getMissingIngredients,
  resolveIngredients,
  sumFoodTotals,
} from '../../../utils/meal-utils';
import { getBehaviorAmountField, getBehaviorMetadataFields } from '../../../utils/metadata-calculation-utils';

interface MealCardProps {
  behavior: BehaviorEntry;
  behaviors: BehaviorEntry[];
  categories: Category[];
  leftById: ReadonlyMap<string, number>;
  onOpen: () => void;
  /** Logs it, or starts cooking a pot. */
  onUse: () => void;
  onBuyMissing: (names: string[]) => void;
}

/** A quick meal: its macros, its ingredients, and how many times the food at home makes it. */
export function MealCard({ behavior, behaviors, categories, leftById, onOpen, onUse, onBuyMissing }: MealCardProps) {
  const { meal } = behavior;
  if (!meal) return null;
  const foods = resolveIngredients(meal.ingredients, behaviors);
  const portions = meal.portions ?? 1;
  const totals = Object.fromEntries(
    Object.entries(sumFoodTotals(foods, categories)).map(([key, value]) => [key, value / portions]),
  );
  const times = getMealTimes(meal, leftById);
  const missing = getMissingIngredients(meal, leftById);
  const missingIds = new Set(missing.map(item => item.behaviorId));
  const fields = getMacroFields(
    foods.map(food => food.behavior),
    categories,
  );
  const enough = times > 0;
  return (
    <View style={styles.card}>
      <Pressable
        style={({ pressed }) => [styles.top, pressed && styles.pressed]}
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`Open ${behavior.name}`}
      >
        <BehaviorIcon
          behavior={behavior}
          size={30}
        />
        <View style={styles.text}>
          <Text
            style={styles.name}
            numberOfLines={2}
          >
            {behavior.name}
          </Text>
          <Text
            style={styles.macros}
            numberOfLines={2}
          >{`${formatMacroLine(fields, totals)}${meal.portions ? ' a portion' : ''}`}</Text>
        </View>
        <View style={[styles.badge, !enough && styles.badgeShort]}>
          <Text
            style={[styles.badgeText, !enough && styles.badgeTextShort]}
            numberOfLines={1}
          >
            {enough ? `Can make ${times}` : `${missingIds.size} missing`}
          </Text>
        </View>
      </Pressable>
      <View style={styles.chips}>
        {foods.map(({ behavior: food, amount }, index) => {
          const short = missingIds.has(food.id);
          const unit = getBehaviorAmountField(food, getBehaviorMetadataFields(food, categories))?.unit ?? '';
          return (
            <View
              key={`${food.id}-${index}`}
              style={[styles.chip, short && styles.badgeShort]}
            >
              <BehaviorIcon
                behavior={food}
                size={13}
              />
              <Text
                style={[styles.chipText, short && styles.badgeTextShort]}
                numberOfLines={1}
              >
                {`${formatFoodAmount(amount, unit)}${short ? ` ${food.name}` : ''}`}
              </Text>
            </View>
          );
        })}
      </View>
      <View style={styles.footer}>
        <Pressable
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          onPress={onOpen}
          accessibilityRole="button"
        >
          <Text style={styles.actionText}>{enough ? 'Change amounts' : 'Open'}</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.action, styles.actionMain, pressed && styles.pressed]}
          onPress={enough ? onUse : () => onBuyMissing(missing.map(item => item.name))}
          accessibilityRole="button"
        >
          <Text
            style={[styles.actionText, styles.actionTextMain]}
            numberOfLines={1}
          >
            {!enough ? 'Add missing to buy' : meal.portions ? `Cook ${meal.portions} portions` : 'Log meal'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.bg.card,
    borderWidth: 1,
    borderColor: Colors.border.default,
    borderRadius: 16,
    overflow: 'hidden',
  },
  pressed: { opacity: 0.6 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingTop: 13, paddingBottom: 8 },
  text: { flex: 1, minWidth: 0 },
  name: { color: Colors.text.primary, fontSize: 17, fontWeight: '700' },
  macros: { color: Colors.text.light, fontSize: 13, marginTop: 1 },
  badge: {
    flexShrink: 0,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: '#1f3d2b',
  },
  badgeShort: { backgroundColor: '#33290f' },
  badgeText: { color: Colors.type.desirable, fontSize: 13, fontWeight: '600' },
  badgeTextShort: { color: Colors.type.neutral },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 14, paddingBottom: 12 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: '100%',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: Colors.bg.input,
  },
  chipText: { flexShrink: 1, color: Colors.text.secondary, fontSize: 12 },
  footer: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: Colors.bg.input },
  action: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' },
  actionMain: { borderLeftWidth: 1, borderLeftColor: Colors.bg.input },
  actionText: { color: Colors.text.secondary, fontSize: 14, fontWeight: '600' },
  actionTextMain: { color: Colors.type.desirable },
});
