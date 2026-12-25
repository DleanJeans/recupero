import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import { type FridgeItem, formatFoodAmount, getDaysLeft, isUseSoon } from '../../../utils/fridge-utils';
import { stripBatchNameDate } from '../../../utils/meal-batch-utils';
import { FoodBox } from './food-box';

interface FoodTileProps {
  item: FridgeItem;
  now: number;
  /** Slots across a shelf. */
  columns: number;
  onPress: () => void;
}

function getTileLine(item: FridgeItem, now: number): string {
  if (isUseSoon(item, now)) {
    const days = getDaysLeft(item.useBy ?? now, now);
    return days < 0 ? 'Past date' : days === 0 ? 'Today' : 'Tomorrow';
  }
  const open = item.pot?.portions.filter(portion => !portion.eaten).length;
  if (open) return `${open} ${open === 1 ? 'portion' : 'portions'} left`;
  return formatFoodAmount(item.left, item.unit);
}

/** One food standing on a shelf, with its name, amount and level on the shelf's edge. */
export function FoodTile({ item, now, columns, onPress }: FoodTileProps) {
  const soon = isUseSoon(item, now);
  const share = item.full > 0 ? Math.min(1, item.left / item.full) : 0;
  const name = item.pot ? stripBatchNameDate(item.behavior.name) : item.behavior.name;
  const line = getTileLine(item, now);
  return (
    <Pressable
      style={({ pressed }) => [{ width: `${((item.pot ? 2 : 1) / columns) * 100}%` }, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${formatFoodAmount(item.left, item.unit)} left${soon ? ', use soon' : ''}`}
    >
      <View style={styles.stand}>
        {item.pot ? (
          <FoodBox
            behavior={item.behavior}
            share={share}
          />
        ) : (
          <BehaviorIcon
            behavior={item.behavior}
            size={34}
          />
        )}
      </View>
      <View style={styles.edge}>
        <Text
          style={styles.name}
          numberOfLines={1}
        >
          {name}
        </Text>
        <Text
          style={[styles.line, soon && styles.soon]}
          numberOfLines={1}
        >
          {line}
        </Text>
        <View style={styles.level}>
          <View style={[styles.fill, soon && styles.fillSoon, { width: `${share * 100}%` }]} />
        </View>
      </View>
    </Pressable>
  );
}

/** The shelf draws its own edge this high, and tiles write on it. */
export const SHELF_EDGE_HEIGHT = 52;

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  stand: { height: 52, alignItems: 'center', justifyContent: 'flex-end' },
  edge: {
    height: SHELF_EDGE_HEIGHT,
    alignItems: 'center',
    paddingHorizontal: 3,
    paddingTop: 6,
  },
  name: { color: Colors.text.primary, fontSize: 12, fontWeight: '600', maxWidth: '100%' },
  line: { color: Colors.text.lightest, fontSize: 12 },
  soon: { color: Colors.type.neutral, fontWeight: '600' },
  level: {
    alignSelf: 'stretch',
    height: 4,
    borderRadius: 2,
    marginTop: 4,
    marginHorizontal: 8,
    backgroundColor: '#00000066',
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: Colors.type.desirable },
  fillSoon: { backgroundColor: Colors.type.neutral },
});
