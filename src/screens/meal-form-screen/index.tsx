import { Ionicons } from '@expo/vector-icons';
import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { v4 as uuidv4 } from 'uuid';
import { AmountStepper } from '../../components/amount-stepper';
import { Button } from '../../components/button';
import { CueScreenHeader } from '../../components/cues/cue-screen-header';
import { EmojiPicker } from '../../components/emoji-picker';
import { MacroNumbers } from '../../components/macro-numbers';
import { SafeAreaView } from '../../components/safe-area-view';
import { SegmentedControl } from '../../components/segmented-control';
import { Text, TextInput } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { useDiscardGuard, useFormChanged } from '../../hooks/use-discard-guard';
import { useFridge } from '../../hooks/use-fridge';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { useBehaviorStore } from '../../store/behavior-store';
import { useFridgeUiStore } from '../../store/fridge-ui-store';
import type { MealRecipe } from '../../types/behavior';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { startCookingMeal } from '../../utils/cook-meal';
import { formatFoodAmount } from '../../utils/fridge-utils';
import { pickBatchCategory } from '../../utils/meal-batch-utils';
import { getMacroFields, getMissingIngredients, resolveIngredients, sumFoodTotals } from '../../utils/meal-utils';
import {
  getBehaviorAmountField,
  getBehaviorMetadataFields,
  parseDecimalInput,
} from '../../utils/metadata-calculation-utils';
import { StackBehaviorPickerModal } from '../behavior-screen/components/stack-behavior-picker-modal';
import { BatchIngredientRow } from '../meal-batch-form-screen/components/batch-ingredient-row';

const DEFAULT_PORTIONS = 4;
const KINDS = [
  { id: 'whole', label: 'Eat it all' },
  { id: 'pot', label: 'Cook portions' },
] as const;

interface Row {
  key: string;
  behaviorId: string;
  amountText: string;
}

/** A quick meal made of food behaviours: change amounts for this time, save them for good, and log or cook it. */
export function MealFormScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const behaviorId = useRoute<RouteProp<RootStackParamList, 'MealForm'>>().params?.behaviorId;
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const { behaviors, categories, foods, items, leftById } = useFridge();
  const existing = behaviorId ? behaviors.find(behavior => behavior.id === behaviorId && behavior.meal) : undefined;
  const [name, setName] = useState(existing?.name ?? '');
  const [icon, setIcon] = useState(typeof existing?.icon === 'string' ? existing.icon : '');
  const [rows, setRows] = useState<Row[]>(() =>
    (existing?.meal?.ingredients ?? []).map(item => ({
      key: uuidv4(),
      behaviorId: item.behaviorId,
      amountText: String(item.amount),
    })),
  );
  const [portions, setPortions] = useState(existing?.meal?.portions);
  const [picking, setPicking] = useState(false);
  const leave = useDiscardGuard(useFormChanged([name.trim(), icon, rows, portions]));

  const unitOf = (id: string) => {
    const food = behaviors.find(behavior => behavior.id === id);
    return (food && getBehaviorAmountField(food, getBehaviorMetadataFields(food, categories))?.unit) ?? '';
  };
  const ingredients = rows.flatMap(row => {
    const food = behaviors.find(behavior => behavior.id === row.behaviorId);
    const amount = parseDecimalInput(row.amountText);
    return food && amount != null && amount > 0 ? [{ behaviorId: food.id, name: food.name, amount }] : [];
  });
  const meal: MealRecipe = { ingredients, ...(portions ? { portions } : {}) };
  const used = resolveIngredients(ingredients, behaviors);
  const fields = getMacroFields(
    used.map(food => food.behavior),
    categories,
  );
  const totals = Object.fromEntries(
    Object.entries(sumFoodTotals(used, categories)).map(([key, value]) => [key, value / (portions ?? 1)]),
  );
  const missing = getMissingIngredients(meal, leftById);
  const ready = name.trim().length > 0 && ingredients.length > 0;

  /** The picker lists food only: raw foods and cooked pots that have something left. */
  const excludeIds = useMemo(() => {
    const allowed = new Set([
      ...foods.map(food => food.id),
      ...items.filter(item => item.pot).map(item => item.behavior.id),
    ]);
    const taken = new Set(rows.map(row => row.behaviorId));
    return behaviors.filter(({ id }) => !allowed.has(id) || taken.has(id)).map(({ id }) => id);
  }, [behaviors, foods, items, rows]);

  const save = (): string => {
    const store = useBehaviorStore.getState();
    const input = { name: name.trim(), icon: icon || existing?.icon, meal };
    if (existing) {
      store.updateBehavior(existing.id, input);
      return existing.id;
    }
    return store.addMealBehavior({
      ...input,
      icon: icon || '🍽️',
      type: used[0]?.behavior.type ?? 'neutral',
      categoryId: pickBatchCategory(
        used.map(food => food.behavior),
        categories,
      )?.category.id,
    });
  };

  const showInFridge = (text: string, undo?: () => void) => {
    useFridgeUiStore.getState().showToast({ text, undo });
    leave();
    navigation.goBack();
  };

  const handleSave = () => {
    save();
    useFridgeUiStore.getState().setTab('meals');
    showInFridge(`${name.trim()} saved`);
  };

  /** Logs these amounts. A meal that is already saved keeps its usual ones. */
  const handleUse = () => {
    const id = existing?.id ?? save();
    if (portions) {
      startCookingMeal({ mealId: id, name: name.trim(), icon: icon || existing?.icon, ingredients, portions }, () => {
        leave();
        navigation.replace('MealBatchForm');
      });
      return;
    }
    const { logMeal, removeLog } = useBehaviorStore.getState();
    const logId = logMeal(id, ingredients);
    showInFridge(`${name.trim()} logged, ingredients taken off the shelves`, () => removeLog(id, logId));
  };

  const describe = (row: Row): { text: string; warn: boolean } => {
    const unit = unitOf(row.behaviorId);
    const amount = parseDecimalInput(row.amountText) ?? 0;
    const left = leftById.get(row.behaviorId) ?? 0;
    if (left <= 0) return { text: 'None at home', warn: true };
    if (amount > left) return { text: `Only ${formatFoodAmount(left, unit)} left`, warn: true };
    return { text: `${formatFoodAmount(left - amount, unit)} left after`, warn: false };
  };

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <CueScreenHeader
        title={existing ? 'Meal' : 'New meal'}
        showBalance={false}
      />
      <KeyboardAwareScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, wideContentStyle(wide, undefined, landscape)]}
        keyboardShouldPersistTaps="handled"
        bottomOffset={24}
      >
        <View style={styles.nameRow}>
          <EmojiPicker
            value={icon}
            onChangeText={setIcon}
            nameHint={name}
            style={styles.emoji}
          />
          <TextInput
            style={styles.name}
            value={name}
            onChangeText={setName}
            placeholder="e.g. Eggs on toast"
            placeholderTextColor={Colors.text.faint}
            accessibilityLabel="Meal name"
          />
        </View>
        <View style={styles.macros}>
          {used.length > 0 ? (
            <>
              <MacroNumbers
                fields={fields}
                totals={totals}
              />
              <Text style={styles.basis}>{portions ? `per portion, ${portions} portions` : 'whole meal'}</Text>
            </>
          ) : (
            <Text style={styles.basis}>Add ingredients to see the macros.</Text>
          )}
        </View>
        <Text style={styles.section}>Ingredients</Text>
        <View style={styles.card}>
          {rows.map(row => {
            const food = behaviors.find(behavior => behavior.id === row.behaviorId);
            const info = food ? describe(row) : { text: 'Deleted, left out', warn: true };
            return (
              <BatchIngredientRow
                key={row.key}
                name={food?.name ?? 'Unknown food'}
                icon={food?.icon}
                subtitle={info.text}
                warn={info.warn}
                amountText={row.amountText}
                unit={unitOf(row.behaviorId)}
                onChangeAmount={amountText =>
                  setRows(current => current.map(item => (item.key === row.key ? { ...item, amountText } : item)))
                }
                editing={false}
                isFirst
                isLast={false}
                onMove={() => {}}
                onRemove={() => setRows(current => current.filter(item => item.key !== row.key))}
                showRemove
                onOpenDetails={
                  food
                    ? () => navigation.navigate('BehaviorLog', { behaviorId: food.id, initialMode: 'details' })
                    : undefined
                }
              />
            );
          })}
          <Pressable
            style={({ pressed }) => [styles.add, pressed && styles.pressed]}
            onPress={() => setPicking(true)}
            accessibilityRole="button"
          >
            <Ionicons
              name="add"
              size={20}
              color={Colors.type.desirable}
            />
            <Text style={styles.addText}>Add ingredients</Text>
          </Pressable>
        </View>
        <SegmentedControl
          options={KINDS}
          value={portions ? 'pot' : 'whole'}
          onChange={kind =>
            setPortions(kind === 'pot' ? (portions ?? existing?.meal?.portions ?? DEFAULT_PORTIONS) : undefined)
          }
          fit
        />
        {portions ? (
          <AmountStepper
            label="Portions"
            value={portions}
            step={1}
            min={1}
            onChange={value => setPortions(Math.max(1, Math.round(value)))}
          />
        ) : null}
        {missing.length > 0 && (
          <Text style={styles.warn}>
            {`Not enough ${missing.map(item => item.name.toLowerCase()).join(', ')} at home. You can still log it, and that food goes to 0.`}
          </Text>
        )}
      </KeyboardAwareScrollView>
      <View
        style={[styles.actions, wideContentStyle(wide, undefined, landscape), { paddingBottom: 12 + insets.bottom }]}
      >
        <Button
          style={styles.action}
          disabled={!ready}
          onPress={handleSave}
        >
          Save meal
        </Button>
        <Button
          variant="primary"
          style={styles.action}
          disabled={!ready}
          onPress={handleUse}
        >
          {portions ? 'Cook a pot' : 'Log meal'}
        </Button>
      </View>
      <StackBehaviorPickerModal
        visible={picking}
        excludeIds={excludeIds}
        onClose={() => setPicking(false)}
        onPickMany={ids => {
          setPicking(false);
          setRows(current => [...current, ...ids.map(id => ({ key: uuidv4(), behaviorId: id, amountText: '' }))]);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 24, gap: 14 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  emoji: { width: 48, height: 48, borderRadius: 10 },
  name: {
    flex: 1,
    minWidth: 0,
    height: 48,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 0,
    backgroundColor: Colors.bg.input,
    color: Colors.text.primary,
    fontSize: 17,
    fontWeight: '600',
  },
  macros: {
    backgroundColor: Colors.bg.card,
    borderWidth: 1,
    borderColor: Colors.border.default,
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  basis: { color: Colors.text.muted, fontSize: 13, textAlign: 'center' },
  section: { color: Colors.text.light, fontSize: 13, fontWeight: '700', marginBottom: -8, marginLeft: 4 },
  card: {
    backgroundColor: Colors.bg.card,
    borderWidth: 1,
    borderColor: Colors.border.default,
    borderRadius: 14,
    overflow: 'hidden',
  },
  add: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 12 },
  addText: { color: Colors.type.desirable, fontSize: 14, fontWeight: '600' },
  pressed: { opacity: 0.6 },
  warn: { color: Colors.type.neutral, fontSize: 13, lineHeight: 18 },
  actions: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 10 },
  action: { flex: 1 },
});
