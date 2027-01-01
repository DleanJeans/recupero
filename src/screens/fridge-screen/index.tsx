import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/button';
import { CueScreenHeader } from '../../components/cues/cue-screen-header';
import { SafeAreaView } from '../../components/safe-area-view';
import { SegmentedControl } from '../../components/segmented-control';
import { Text } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { useFabCollapse } from '../../hooks/use-fab-collapse';
import { useFridge } from '../../hooks/use-fridge';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { useBehaviorStore } from '../../store/behavior-store';
import { type FridgeTab, useFridgeUiStore } from '../../store/fridge-ui-store';
import { useSettingsStore } from '../../store/settings-store';
import type { BehaviorEntry } from '../../types/behavior';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { getCookBatchCategoryIds } from '../../utils/cook-batch-utils';
import { startCookingMeal } from '../../utils/cook-meal';
import { addToShoppingList } from '../../utils/food-shopping';
import { getBoughtFoods, getFridgeItem, isUseSoon, pickMealForSoon } from '../../utils/fridge-utils';
import { getMealTimes } from '../../utils/meal-utils';
import { getBehaviorAmountField, getBehaviorMetadataFields } from '../../utils/metadata-calculation-utils';
import { AddBehaviorFab } from '../home-screen/components/add-behavior-fab';
import { BatchLeftoverModal } from '../home-screen/components/batch-leftover-modal';
import { AddFoodSheet } from './components/add-food-sheet';
import { FoodPickerSheet } from './components/food-picker-sheet';
import { FoodSheet } from './components/food-sheet';
import { FridgeList } from './components/fridge-list';
import { FridgeShelves } from './components/fridge-shelves';
import { FridgeSummaryCard } from './components/fridge-summary-card';
import { FridgeToast } from './components/fridge-toast';
import { MealCard } from './components/meal-card';
import { UseSoonBanner } from './components/use-soon-banner';

const TABS: { id: FridgeTab; label: string }[] = [
  { id: 'food', label: 'Food' },
  { id: 'meals', label: 'Meals' },
];

type OpenSheet = { kind: 'food' | 'add' | 'weigh'; behaviorId: string } | { kind: 'pick' };

/** Food at home: how many days it lasts, what stands on which shelf, and quick meals to make from it. */
export function FridgeScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const { collapsed, onScroll } = useFabCollapse();
  const { behaviors, categories, items, foods, leftById, meals, coverage } = useFridge();
  const tasks = useBehaviorStore(state => state.tasks);
  const tab = useFridgeUiStore(state => state.tab);
  const look = useFridgeUiStore(state => state.look);
  const { setTab, setLook, showToast } = useFridgeUiStore.getState();
  const [sheet, setSheet] = useState<OpenSheet>();
  const now = Date.now();

  const soon = items.filter(item => isUseSoon(item, now));
  const bought = useMemo(
    () => (sheet?.kind === 'pick' ? getBoughtFoods(tasks ?? [], behaviors, categories, Date.now()) : []),
    [sheet, tasks, behaviors, categories],
  );
  const portions = items.reduce(
    (total, item) => total + (item.pot?.portions.filter(portion => !portion.eaten).length ?? 0),
    0,
  );
  const sortedMeals = useMemo(
    () =>
      [...meals].sort(
        (a, b) =>
          Number(getMealTimes(b.meal ?? { ingredients: [] }, leftById) > 0) -
            Number(getMealTimes(a.meal ?? { ingredients: [] }, leftById) > 0) ||
          (b.lastTimestamp ?? 0) - (a.lastTimestamp ?? 0),
      ),
    [meals, leftById],
  );
  const target = sheet && sheet.kind !== 'pick' ? behaviors.find(({ id }) => id === sheet.behaviorId) : undefined;
  const targetItem = target
    ? (items.find(item => item.behavior.id === target.id) ?? getFridgeItem(target, categories))
    : undefined;
  const foodCategoryId =
    foods[0]?.categoryId ?? getCookBatchCategoryIds(categories, useSettingsStore.getState().cookBatchCategoryIds)[0];

  const openFood = (behaviorId: string) => setSheet({ kind: 'food', behaviorId });
  const openMeal = (behaviorId: string) => navigation.navigate('MealForm', { behaviorId });
  const closeSheet = () => setSheet(undefined);

  const handleUseMeal = (behavior: BehaviorEntry) => {
    const { meal } = behavior;
    if (!meal) return;
    if (meal.portions) {
      startCookingMeal(
        {
          mealId: behavior.id,
          name: behavior.name,
          icon: behavior.icon,
          ingredients: meal.ingredients,
          portions: meal.portions,
        },
        () => navigation.navigate('MealBatchForm'),
      );
      return;
    }
    const { logMeal, removeLog } = useBehaviorStore.getState();
    const logId = logMeal(behavior.id);
    showToast({
      text: `${behavior.name} logged, ingredients taken off the shelves`,
      undo: () => removeLog(behavior.id, logId),
    });
  };

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <CueScreenHeader
        title="Fridge"
        showBalance={false}
        right={
          tab === 'food' && items.length > 0 ? (
            <Button
              variant="icon"
              onPress={() => setLook(look === 'shelves' ? 'list' : 'shelves')}
              accessibilityLabel={look === 'shelves' ? 'Show as a list' : 'Show the shelves'}
            >
              <Ionicons
                name={look === 'shelves' ? 'list' : 'grid-outline'}
                size={22}
                color={Colors.text.secondary}
              />
            </Button>
          ) : undefined
        }
      />
      <View style={[styles.tabs, wideContentStyle(wide, undefined, landscape)]}>
        <SegmentedControl
          options={TABS}
          value={tab}
          onChange={setTab}
          fit
        />
      </View>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          wideContentStyle(wide, undefined, landscape),
          { paddingBottom: 96 + insets.bottom },
        ]}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        {tab === 'food' ? (
          <>
            {items.length > 0 ? (
              <FridgeSummaryCard
                coverage={coverage}
                portions={portions}
                onSetGoals={
                  foodCategoryId ? () => navigation.navigate('CategoryForm', { categoryId: foodCategoryId }) : undefined
                }
              />
            ) : (
              <Text style={styles.hint}>
                {foods.length > 0
                  ? 'Add the food you have to see how many days it lasts. Logging or cooking it takes it off the shelves.'
                  : 'Foods need a category with a weight and rates per 100 g, like calories. Cooked meals show up here by themselves.'}
              </Text>
            )}
            <UseSoonBanner
              soon={soon}
              suggestion={pickMealForSoon(meals, soon, leftById)}
              onOpenFood={openFood}
              onOpenMeal={openMeal}
            />
            {look === 'list' && items.length > 0 ? (
              <FridgeList
                items={items}
                categories={categories}
                now={now}
                onOpen={openFood}
              />
            ) : (
              <FridgeShelves
                items={items}
                categories={categories}
                now={now}
                onOpen={openFood}
              />
            )}
          </>
        ) : sortedMeals.length > 0 ? (
          sortedMeals.map(meal => (
            <MealCard
              key={meal.id}
              behavior={meal}
              behaviors={behaviors}
              categories={categories}
              leftById={leftById}
              onOpen={() => openMeal(meal.id)}
              onUse={() => handleUseMeal(meal)}
              onBuyMissing={names => showToast({ text: addToShoppingList(names) })}
            />
          ))
        ) : (
          <Text style={styles.hint}>
            A meal is a list of your foods with amounts, like eggs, bread and cheese. Logging it once logs them all.
          </Text>
        )}
      </ScrollView>
      <View style={[styles.fab, { bottom: 20 + insets.bottom }]}>
        <AddBehaviorFab
          collapsed={collapsed}
          label={tab === 'food' ? 'Add food' : 'New meal'}
          onPress={() => (tab === 'food' ? setSheet({ kind: 'pick' }) : navigation.navigate('MealForm'))}
        />
      </View>
      <FridgeToast bottom={80 + insets.bottom} />

      {sheet?.kind === 'pick' && (
        <FoodPickerSheet
          foods={foods}
          bought={bought}
          leftById={leftById}
          getUnit={food => getBehaviorAmountField(food, getBehaviorMetadataFields(food, categories))?.unit ?? ''}
          onPick={behaviorId => setSheet({ kind: 'add', behaviorId })}
          onCreate={name => {
            closeSheet();
            navigation.navigate('BehaviorForm', { defaultName: name, defaultCategoryId: foodCategoryId });
          }}
          onClose={closeSheet}
        />
      )}
      {sheet?.kind === 'food' && targetItem && (
        <FoodSheet
          key={sheet.behaviorId}
          item={targetItem}
          now={now}
          onClose={closeSheet}
          onWeigh={() => setSheet({ kind: 'weigh', behaviorId: sheet.behaviorId })}
        />
      )}
      {sheet?.kind === 'add' && target && (
        <AddFoodSheet
          key={sheet.behaviorId}
          behavior={target}
          left={leftById.get(target.id) ?? 0}
          onClose={closeSheet}
        />
      )}
      {sheet?.kind === 'weigh' && target && (
        <BatchLeftoverModal
          behavior={target}
          onClose={closeSheet}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  tabs: { paddingHorizontal: 14, paddingBottom: 10 },
  content: { paddingHorizontal: 14, gap: 12 },
  hint: { color: Colors.text.light, fontSize: 14, lineHeight: 20, paddingHorizontal: 4 },
  fab: { position: 'absolute', right: 16 },
});
