import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useMeasuredWidth } from '../../../hooks/use-wide-layout';
import type { Category, FoodPlace } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { type FridgeItem, isCalorieField, packShelves } from '../../../utils/fridge-utils';
import { getMacroFields, sumFoodTotals } from '../../../utils/meal-utils';
import { FoodTile, SHELF_EDGE_HEIGHT } from './food-tile';

const MIN_TILE = 84;

const ZONES: { place: FoodPlace; label: string; colors: [string, string] }[] = [
  { place: 'freezer', label: 'Freezer', colors: ['#35566d', '#233b4c'] },
  { place: 'fridge', label: 'Fridge', colors: ['#5d757e', '#28353b'] },
  { place: 'pantry', label: 'Pantry', colors: ['#5a4433', '#3f2f24'] },
];

interface FridgeShelvesProps {
  items: FridgeItem[];
  categories: Category[];
  now: number;
  onOpen: (behaviorId: string) => void;
}

/** A drawn freezer and fridge, with a pantry cupboard under it, and the food standing on their shelves. */
export function FridgeShelves({ items, categories, now, onOpen }: FridgeShelvesProps) {
  const [width, onLayout] = useMeasuredWidth();
  const columns = Math.max(3, Math.min(8, Math.floor((width - 28) / MIN_TILE)));
  const calories = getMacroFields(
    items.map(item => item.behavior),
    categories,
  ).find(isCalorieField);

  const renderZone = ({ place, label, colors }: (typeof ZONES)[number]) => {
    const here = items.filter(item => item.place === place);
    const wood = place === 'pantry';
    const kcal = calories
      ? sumFoodTotals(
          here.filter(item => item.counted).map(item => ({ behavior: item.behavior, amount: item.left })),
          categories,
        )[calories.key]
      : undefined;
    return (
      <LinearGradient
        key={place}
        colors={colors}
        style={styles.zone}
      >
        <View style={styles.zoneHead}>
          <Text style={styles.zoneName}>{label}</Text>
          {kcal ? (
            <Text
              style={styles.zoneKcal}
              numberOfLines={1}
            >{`${Math.round(kcal).toLocaleString('en-US')} ${calories?.unit || 'kcal'}`}</Text>
          ) : null}
        </View>
        {here.length === 0 && <Text style={styles.empty}>Nothing in here</Text>}
        {width > 0 &&
          packShelves(here, columns).map(shelf => (
            <View
              key={shelf[0].behavior.id}
              style={styles.shelf}
            >
              {/* The shelf runs the full width, also where nothing stands on it */}
              <View style={[styles.shelfEdge, wood && styles.shelfEdgeWood]} />
              {shelf.map(item => (
                <FoodTile
                  key={item.behavior.id}
                  item={item}
                  now={now}
                  columns={columns}
                  onPress={() => onOpen(item.behavior.id)}
                />
              ))}
            </View>
          ))}
      </LinearGradient>
    );
  };

  return (
    <View
      style={styles.wrap}
      onLayout={onLayout}
    >
      <LinearGradient
        colors={['#50575c', '#2f3336']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.unit}
      >
        {ZONES.slice(0, 2).map(renderZone)}
      </LinearGradient>
      <View style={[styles.unit, styles.cupboard]}>{ZONES.slice(2).map(renderZone)}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  unit: { borderRadius: 20, padding: 8, gap: 8, borderTopWidth: 1, borderTopColor: '#727a80' },
  cupboard: { backgroundColor: '#6b4f39', borderTopColor: '#93714f' },
  zone: { borderRadius: 13, overflow: 'hidden', paddingHorizontal: 6 },
  zoneHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingTop: 9, paddingHorizontal: 6 },
  zoneName: { color: Colors.text.primary, fontSize: 13, fontWeight: '700' },
  zoneKcal: { color: '#ffffffb8', fontSize: 13, flexShrink: 0 },
  empty: { color: '#ffffffb0', fontSize: 13, textAlign: 'center', paddingVertical: 16 },
  shelf: { flexDirection: 'row', paddingTop: 6 },
  shelfEdge: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: SHELF_EDGE_HEIGHT,
    borderTopWidth: 2,
    borderTopColor: '#e8f7fc99',
    backgroundColor: '#d9eef624',
  },
  shelfEdgeWood: { borderTopColor: '#b98d63', backgroundColor: '#2c1f16aa' },
});
