import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { Text, TextInput } from '../../../components/text';
import type { BehaviorEntry } from '../../../types/behavior';
import { capitalizeFirst } from '../../../utils/behavior-group-utils';
import { Colors } from '../../../utils/colors';
import { formatFoodAmount } from '../../../utils/fridge-utils';
import { FoodSheetFrame } from './food-sheet-frame';

interface FoodPickerSheetProps {
  foods: BehaviorEntry[];
  /** Ticked off the shopping list and not put away yet. */
  bought: BehaviorEntry[];
  leftById: ReadonlyMap<string, number>;
  getUnit: (behavior: BehaviorEntry) => string;
  onPick: (behaviorId: string) => void;
  onCreate: (name: string) => void;
  onClose: () => void;
}

interface FoodRowProps {
  behavior: BehaviorEntry;
  right: string;
  highlight?: boolean;
  onPress: () => void;
}

function FoodRow({ behavior, right, highlight, onPress }: FoodRowProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <View style={styles.icon}>
        <BehaviorIcon
          behavior={behavior}
          size={24}
        />
      </View>
      <Text
        style={styles.name}
        numberOfLines={1}
      >
        {behavior.name}
      </Text>
      <Text
        style={[styles.right, highlight && styles.highlight]}
        numberOfLines={1}
      >
        {right}
      </Text>
    </Pressable>
  );
}

/** Which food to put away: just bought ones first, then every food behaviour. */
export function FoodPickerSheet({ foods, bought, leftById, getUnit, onPick, onCreate, onClose }: FoodPickerSheetProps) {
  const [query, setQuery] = useState('');
  const search = query.trim().toLowerCase();
  const matches = foods
    .filter(food => food.name.toLowerCase().includes(search))
    // Foods kept at home before come first, then the ones eaten last
    .sort(
      (a, b) => Number(b.stock != null) - Number(a.stock != null) || (b.lastTimestamp ?? 0) - (a.lastTimestamp ?? 0),
    );
  return (
    <FoodSheetFrame
      title="Add food"
      onClose={onClose}
    >
      <TextInput
        style={styles.search}
        value={query}
        onChangeText={setQuery}
        placeholder="Search your foods"
        placeholderTextColor={Colors.text.faint}
        autoCorrect={false}
      />
      {bought.length > 0 && !search && (
        <View>
          <Text style={styles.section}>Just bought</Text>
          {bought.map(food => (
            <FoodRow
              key={food.id}
              behavior={food}
              right="Put away"
              highlight
              onPress={() => onPick(food.id)}
            />
          ))}
          <Text style={[styles.section, styles.sectionNext]}>All foods</Text>
        </View>
      )}
      <View>
        {matches.map(food => {
          const left = leftById.get(food.id);
          return (
            <FoodRow
              key={food.id}
              behavior={food}
              right={left ? formatFoodAmount(left, getUnit(food)) : ''}
              onPress={() => onPick(food.id)}
            />
          );
        })}
        {search && !foods.some(food => food.name.trim().toLowerCase() === search) ? (
          <Pressable
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            onPress={() => onCreate(capitalizeFirst(query.trim()))}
            accessibilityRole="button"
          >
            <View style={styles.icon}>
              <Ionicons
                name="add"
                size={22}
                color={Colors.type.desirable}
              />
            </View>
            <Text
              style={[styles.name, styles.highlight]}
              numberOfLines={1}
            >{`Create "${capitalizeFirst(query.trim())}"`}</Text>
          </Pressable>
        ) : null}
      </View>
    </FoodSheetFrame>
  );
}

const styles = StyleSheet.create({
  search: {
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 0,
    backgroundColor: Colors.bg.input,
    color: Colors.text.primary,
    fontSize: 16,
  },
  section: { color: Colors.text.light, fontSize: 13, fontWeight: '700' },
  sectionNext: { marginTop: 14 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 50,
    borderBottomWidth: 1,
    borderBottomColor: Colors.bg.input,
  },
  pressed: { opacity: 0.6 },
  icon: { width: 30, alignItems: 'center' },
  name: { flex: 1, minWidth: 0, color: Colors.text.primary, fontSize: 15, fontWeight: '600' },
  right: { flexShrink: 0, color: Colors.text.muted, fontSize: 13 },
  highlight: { color: Colors.type.desirable, fontWeight: '600' },
});
