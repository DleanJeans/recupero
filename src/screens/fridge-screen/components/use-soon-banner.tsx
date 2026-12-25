import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { Text } from '../../../components/text';
import type { BehaviorEntry } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import type { FridgeItem } from '../../../utils/fridge-utils';

interface UseSoonBannerProps {
  soon: FridgeItem[];
  suggestion?: { meal: BehaviorEntry; uses: number };
  onOpenFood: (behaviorId: string) => void;
  onOpenMeal: (behaviorId: string) => void;
}

/** Foods at their last day, with a meal that uses them when one can be made. */
export function UseSoonBanner({ soon, suggestion, onOpenFood, onOpenMeal }: UseSoonBannerProps) {
  if (soon.length === 0) return null;
  const names = soon.map(item => item.behavior.name);
  const title =
    names.length <= 2 ? `${names.join(' and ')}: use by tomorrow` : `${names.length} foods to use by tomorrow`;
  const detail = suggestion
    ? `${suggestion.meal.name} uses ${soon.length === 1 ? 'it' : suggestion.uses === soon.length ? (soon.length === 2 ? 'both' : 'them all') : `${suggestion.uses} of them`}`
    : 'Tap to eat or freeze';
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={() => (suggestion ? onOpenMeal(suggestion.meal.id) : onOpenFood(soon[0].behavior.id))}
      accessibilityRole="button"
    >
      <View style={styles.icons}>
        {soon.slice(0, 2).map(item => (
          <BehaviorIcon
            key={item.behavior.id}
            behavior={item.behavior}
            size={22}
          />
        ))}
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        <Text
          style={styles.detail}
          numberOfLines={1}
        >
          {detail}
        </Text>
      </View>
      <Ionicons
        name="chevron-forward"
        size={18}
        color={Colors.type.neutral}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#2b2411',
    borderWidth: 1,
    borderColor: '#54431a',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  pressed: { opacity: 0.7 },
  icons: { flexDirection: 'row', gap: 2 },
  text: { flex: 1, minWidth: 0 },
  title: { color: Colors.text.primary, fontSize: 14, fontWeight: '700' },
  detail: { color: '#d9c795', fontSize: 13, marginTop: 1 },
});
