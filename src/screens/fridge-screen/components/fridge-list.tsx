import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { Text } from '../../../components/text';
import type { Category } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { FOOD_PLACES, type FridgeItem, formatFoodAmount, formatUseBy, isUseSoon } from '../../../utils/fridge-utils';
import { formatMacroLine } from '../../../utils/meal-batch-utils';
import { getMacroFields, sumFoodTotals } from '../../../utils/meal-utils';

interface FridgeListProps {
  items: FridgeItem[];
  categories: Category[];
  now: number;
  onOpen: (behaviorId: string) => void;
}

/** The food at home as rows, by place, what to use first on top. */
export function FridgeList({ items, categories, now, onOpen }: FridgeListProps) {
  return (
    <View style={styles.wrap}>
      {FOOD_PLACES.map(({ id, label }) => {
        const here = items
          .filter(item => item.place === id)
          .sort((a, b) => (a.useBy ?? Infinity) - (b.useBy ?? Infinity));
        if (here.length === 0) return null;
        return (
          <View key={id}>
            <Text style={styles.place}>{label}</Text>
            <View style={styles.card}>
              {here.map((item, index) => {
                const { behavior } = item;
                const macros = sumFoodTotals([{ behavior, amount: item.left }], categories);
                const detail = [
                  item.useBy != null ? formatUseBy(item.useBy, now) : '',
                  item.counted ? '' : 'not counted',
                ].filter(Boolean);
                return (
                  <Pressable
                    key={behavior.id}
                    style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && styles.pressed]}
                    onPress={() => onOpen(behavior.id)}
                    accessibilityRole="button"
                  >
                    <View style={styles.icon}>
                      <BehaviorIcon
                        behavior={behavior}
                        size={25}
                      />
                    </View>
                    <View style={styles.text}>
                      <Text
                        style={styles.name}
                        numberOfLines={1}
                      >
                        {behavior.name}
                      </Text>
                      <Text
                        style={[styles.sub, isUseSoon(item, now) && styles.soon]}
                        numberOfLines={1}
                      >
                        {detail.join(', ')}
                      </Text>
                    </View>
                    <View style={styles.right}>
                      <Text
                        style={styles.amount}
                        numberOfLines={1}
                      >
                        {formatFoodAmount(item.left, item.unit)}
                      </Text>
                      <Text
                        style={styles.sub}
                        numberOfLines={1}
                      >
                        {formatMacroLine(getMacroFields([behavior], categories).slice(0, 2), macros)}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  place: { color: Colors.text.light, fontSize: 13, fontWeight: '700', marginLeft: 4, marginBottom: 6 },
  card: {
    backgroundColor: Colors.bg.card,
    borderWidth: 1,
    borderColor: Colors.border.default,
    borderRadius: 16,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 12, minHeight: 56 },
  divider: { borderTopWidth: 1, borderTopColor: Colors.bg.input },
  pressed: { opacity: 0.6 },
  icon: { width: 32, alignItems: 'center' },
  text: { flex: 1, minWidth: 0 },
  name: { color: Colors.text.primary, fontSize: 15, fontWeight: '600' },
  sub: { color: Colors.text.muted, fontSize: 12, marginTop: 1 },
  soon: { color: Colors.type.neutral },
  right: { alignItems: 'flex-end', flexShrink: 0 },
  amount: { color: Colors.text.primary, fontSize: 14, fontWeight: '700' },
});
