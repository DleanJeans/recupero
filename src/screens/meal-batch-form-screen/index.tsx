import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { v4 as uuidv4 } from 'uuid';
import { BehaviorIcon } from '../../components/behavior-icon';
import { Button } from '../../components/button';
import { CueScreenHeader } from '../../components/cues/cue-screen-header';
import { CueSectionLabel } from '../../components/cues/cue-section-label';
import { EmojiPicker } from '../../components/emoji-picker';
import { RunningTimerPill } from '../../components/running-timer-pill';
import { SafeAreaView } from '../../components/safe-area-view';
import { Text, TextInput } from '../../components/text';
import { useFabCollapse } from '../../hooks/use-fab-collapse';
import { useBehaviorStore } from '../../store/behavior-store';
import {
  type DraftIngredient,
  type DraftPortion,
  EMPTY_MEAL_BATCH_DRAFT,
  useMealBatchDraftStore,
} from '../../store/meal-batch-draft-store';
import { useSettingsStore } from '../../store/settings-store';
import { useTimerStore } from '../../store/timer-store';
import type { BehaviorEntry } from '../../types/behavior';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { getCookBatchCategoryIds } from '../../utils/cook-batch-utils';
import { getCookRaceStats } from '../../utils/cook-race-utils';
import {
  buildBatchName,
  getBatchRates,
  getIngredientTotals,
  getPortionValues,
  getSuggestedPortionAmount,
  getWaterChangeText,
  pickBatchCategory,
  stripBatchNameDate,
  sumBatchTotals,
} from '../../utils/meal-batch-utils';
import {
  getBehaviorAmountField,
  getBehaviorMetadataFields,
  getCalculatedMetadataFields,
  parseDecimalInput,
} from '../../utils/metadata-calculation-utils';
import {
  autoAssignIngredients,
  type DraftStep,
  getRecipeSteps,
  moveItem,
  parseStepsText,
  toSavedRecipe,
} from '../../utils/recipe-step-utils';
import { formatClockDuration } from '../../utils/time-utils';
import { StackBehaviorPickerModal } from '../behavior-screen/components/stack-behavior-picker-modal';
import { AddBehaviorFab } from '../home-screen/components/add-behavior-fab';
import { BatchIngredientRow } from './components/batch-ingredient-row';
import { BatchTotalsCard } from './components/batch-totals-card';
import { CookRaceBar } from './components/cook-race-bar';
import { MacroPickerModal } from './components/macro-picker-modal';
import { PastMealPickerModal } from './components/past-meal-picker-modal';
import { PortionRow } from './components/portion-row';
import { RecipeStepsSection } from './components/recipe-steps-section';

type MealBatchFormRoute = NativeStackScreenProps<RootStackParamList, 'MealBatchForm'>['route'];

const RATE_BASIS = 100;

/** "Cook a batch": pick ingredient behaviours, weigh each, enter the cooked weight. Creates (or edits) one food
 *  behaviour whose per-100 rates are the batch totals spread over the cooked weight. */
export function MealBatchFormScreen() {
  const insets = useSafeAreaInsets();
  const { collapsed: fabCollapsed, onScroll } = useFabCollapse();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<MealBatchFormRoute>();
  const behaviorId = route.params?.behaviorId;
  const behaviors = useBehaviorStore(state => state.behaviors);
  const categories = useBehaviorStore(state => state.categories);
  const addBatchBehavior = useBehaviorStore(state => state.addBatchBehavior);
  const updateBehavior = useBehaviorStore(state => state.updateBehavior);
  const existing = useMemo(
    () => (behaviorId ? behaviors.find(behavior => behavior.id === behaviorId && behavior.batch) : undefined),
    [behaviorId, behaviors],
  );

  /** A new meal starts from the saved draft, so leaving the screen (ingredient timers, picker) loses nothing. */
  const [initial] = useState(() => (existing ? undefined : useMealBatchDraftStore.getState().draft));
  const [name, setName] = useState(existing ? stripBatchNameDate(existing.name) : (initial?.name ?? ''));
  const [emoji, setEmoji] = useState(
    typeof existing?.icon === 'string' ? existing.icon : (initial?.emoji ?? EMPTY_MEAL_BATCH_DRAFT.emoji),
  );
  const [rows, setRows] = useState<DraftIngredient[]>(() =>
    existing
      ? (existing.batch?.ingredients ?? []).map(ingredient => ({
          key: uuidv4(),
          behaviorId: ingredient.behaviorId,
          amountText: String(ingredient.amount),
        }))
      : (initial?.rows ?? []),
  );
  const [cookedText, setCookedText] = useState(
    existing?.batch ? String(existing.batch.cookedAmount) : (initial?.cookedText ?? ''),
  );
  /** Until the user types a cooked weight, it follows the sum of the raw ingredient amounts. */
  const [cookedEdited, setCookedEdited] = useState(existing?.batch != null || initial?.cookedEdited === true);
  const [portionsText, setPortionsText] = useState(
    existing?.batch?.plannedPortions ? String(existing.batch.plannedPortions) : (initial?.portionsText ?? ''),
  );
  /** The cooked food weighed out as portions; their total becomes the cooked weight. */
  const [portionRows, setPortionRows] = useState<DraftPortion[]>(() =>
    existing
      ? (existing.batch?.portions ?? []).map(portion => ({
          id: portion.id,
          amountText: String(portion.amount),
          done: portion.done,
        }))
      : (initial?.portions ?? []),
  );
  const [baseBehaviorId, setBaseBehaviorId] = useState<string | undefined>(
    existing ? existing.batch?.baseBehaviorId : initial?.baseBehaviorId,
  );
  /** Which calculated macro each ingredient row shows under its name (first one until chosen). */
  const [shownKey, setShownKey] = useState<string | undefined>();
  const [steps, setSteps] = useState<DraftStep[]>(() =>
    existing
      ? getRecipeSteps(existing.batch, uuidv4)
      : (initial?.steps ?? (initial?.stepsText ? parseStepsText(initial.stepsText, uuidv4) : [])),
  );
  const [pastOpen, setPastOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [basePickerOpen, setBasePickerOpen] = useState(false);
  const baseBehavior = baseBehaviorId ? behaviors.find(behavior => behavior.id === baseBehaviorId) : undefined;
  /** Start of the base behaviour's running timer, if it has one. */
  const baseStart = useTimerStore(state => {
    if (baseBehaviorId == null) return undefined;
    const session = [state, ...state.parked].find(
      candidate =>
        candidate.lockedBehaviorId === baseBehaviorId && candidate.startTimestamp != null && candidate.pausedAt == null,
    );
    return session?.startTimestamp;
  });
  /** Stop time of the base behaviour's timer when it was stopped but not logged yet. */
  const baseStop = useTimerStore(state => {
    if (baseBehaviorId == null) return undefined;
    return [state, ...state.parked].find(
      candidate =>
        candidate.lockedBehaviorId === baseBehaviorId && candidate.startTimestamp != null && candidate.pausedAt == null,
    )?.stopTimestamp;
  });
  const baseRunning = baseStart != null && baseStop == null;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!baseRunning) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [baseRunning]);

  /** The cooking session to show under "Cooked as": the timer, else the latest timed log of the base behaviour. */
  const baseSession = useMemo(() => {
    if (baseStart != null) return { start: baseStart, end: baseStop ?? now, fromLog: false };
    const timed = (baseBehavior?.logs ?? [])
      .filter(log => log.endTimestamp != null && log.endTimestamp > log.timestamp)
      .sort(
        (a, b) =>
          Number(b.cookBatchId === existing?.id) - Number(a.cookBatchId === existing?.id) || b.timestamp - a.timestamp,
      )[0];
    return timed?.endTimestamp != null ? { start: timed.timestamp, end: timed.endTimestamp, fromLog: true } : undefined;
  }, [baseStart, baseStop, now, baseBehavior, existing?.id]);
  const baseRace = useMemo(
    () => (baseSession ? getCookRaceStats(baseBehavior?.logs ?? [], baseSession.start) : {}),
    [baseSession, baseBehavior],
  );

  useEffect(() => {
    if (existing) return;
    useMealBatchDraftStore.getState().setDraft({
      name,
      emoji,
      rows,
      cookedText,
      cookedEdited,
      portionsText,
      baseBehaviorId,
      steps,
      portions: portionRows,
    });
  }, [existing, name, emoji, rows, cookedText, cookedEdited, portionsText, baseBehaviorId, steps, portionRows]);

  /** Copies a past meal's ingredients, weights and steps into this form so it can be cooked again. */
  const usePastMeal = (meal: BehaviorEntry) => {
    const past = meal.batch;
    setPastOpen(false);
    if (!past) return;
    setName(stripBatchNameDate(meal.name));
    if (typeof meal.icon === 'string') setEmoji(meal.icon);
    setRows(
      past.ingredients.map(ingredient => ({
        key: uuidv4(),
        behaviorId: ingredient.behaviorId,
        amountText: String(ingredient.amount),
      })),
    );
    setCookedText(String(past.cookedAmount));
    setCookedEdited(true);
    setPortionsText(past.plannedPortions ? String(past.plannedPortions) : '');
    setPortionRows([]);
    setBaseBehaviorId(past.baseBehaviorId);
    setSteps(getRecipeSteps(past, uuidv4).map(step => ({ ...step, id: uuidv4() })));
  };

  /** Once, when the form opens: steps with no ingredients yet (like converted old notes) get them from their text. */
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once on open
  useEffect(() => {
    const options = rows.flatMap(row => {
      const behavior = behaviors.find(candidate => candidate.id === row.behaviorId);
      return behavior ? [{ id: behavior.id, name: behavior.name }] : [];
    });
    setSteps(current =>
      current.map(step => (step.ingredientIds == null ? autoAssignIngredients([step], options)[0] : step)),
    );
  }, []);

  /** Crosses a portion off by hand. On a saved meal the tick is kept right away, without pressing Save. */
  const togglePortionDone = (portionId: string) => {
    const done = !portionRows.find(row => row.id === portionId)?.done;
    setPortionRows(current => current.map(row => (row.id === portionId ? { ...row, done } : row)));
    const saved = existing?.batch;
    if (!existing || !saved?.portions?.some(portion => portion.id === portionId)) return;
    updateBehavior(existing.id, {
      batch: {
        ...saved,
        portions: saved.portions.map(portion =>
          portion.id === portionId
            ? { id: portion.id, amount: portion.amount, ...(done ? { done: true } : {}) }
            : portion,
        ),
      },
    });
  };

  const discardDraft = () =>
    Alert.alert('Discard this meal?', 'The name, ingredients and weights you entered are cleared.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          const empty = EMPTY_MEAL_BATCH_DRAFT;
          setName(empty.name);
          setEmoji(empty.emoji);
          setRows([]);
          setCookedText('');
          setCookedEdited(false);
          setPortionsText('');
          setBaseBehaviorId(undefined);
          setSteps([]);
          setPortionRows([]);
          useMealBatchDraftStore.getState().clearDraft();
        },
      },
    ]);

  const startIngredientTimer = (ingredientId: string, ingredientName: string) => {
    // Starts in the background: the running timer shows as a pill on this screen (and over other apps).
    useTimerStore.getState().start(ingredientId, Date.now(), ingredientName || undefined);
  };

  const ingredientBehaviors = useMemo(
    () =>
      rows
        .map(row => behaviors.find(behavior => behavior.id === row.behaviorId))
        .filter((behavior): behavior is BehaviorEntry => behavior != null),
    [rows, behaviors],
  );
  const picked = useMemo(() => pickBatchCategory(ingredientBehaviors, categories), [ingredientBehaviors, categories]);
  const fields = picked?.fields ?? [];
  const calculatedFields = getCalculatedMetadataFields(fields);
  const shownField = calculatedFields.find(field => field.key === shownKey) ?? calculatedFields[0];
  const [macroPickerOpen, setMacroPickerOpen] = useState(false);
  const amountSource = ingredientBehaviors.find(behavior => behavior.categoryId === picked?.category.id);
  const amountField = amountSource ? getBehaviorAmountField(amountSource, fields) : undefined;
  const unit = amountField?.unit ?? '';

  const inputs = rows.flatMap(row => {
    const behavior = behaviors.find(candidate => candidate.id === row.behaviorId);
    const amount = parseDecimalInput(row.amountText);
    return behavior && amount != null ? [{ behavior, amount }] : [];
  });
  const rawTotal = Math.round(inputs.reduce((sum, input) => sum + input.amount, 0) * 100) / 100;
  const weighedPortions = portionRows.flatMap(row => {
    const amount = parseDecimalInput(row.amountText);
    return amount != null && amount > 0 ? [{ id: row.id, amount, ...(row.done ? { done: true } : {}) }] : [];
  });
  const portionsTotal = Math.round(weighedPortions.reduce((sum, portion) => sum + portion.amount, 0) * 100) / 100;
  /** Until a cooked weight is typed, it follows the weighed portions, else the raw ingredients. */
  const autoCooked = portionsTotal > 0 ? portionsTotal : rawTotal;
  const shownCookedText = cookedEdited ? cookedText : autoCooked > 0 ? String(autoCooked) : '';
  const cooked = parseDecimalInput(shownCookedText);
  const portions = weighedPortions.length > 0 ? weighedPortions.length : parseDecimalInput(portionsText);
  const totals = useMemo(() => sumBatchTotals(fields, inputs), [fields, inputs]);
  const rates = getBatchRates(totals, cooked ?? 0, RATE_BASIS);
  const suggestedPortion = getSuggestedPortionAmount(cooked ?? 0, portions ?? undefined);
  const portionValues = getPortionValues(totals, cooked ?? 0, suggestedPortion ?? 0);

  /** Each ingredient is weighed in its own amount unit (g for weight, ml for volume). */
  const getIngredientUnit = (behavior: BehaviorEntry): string =>
    getBehaviorAmountField(behavior, getBehaviorMetadataFields(behavior, categories))?.unit ?? unit;

  const createIngredient = (ingredientName: string): string | undefined => {
    const categoryId =
      picked?.category.id ??
      getCookBatchCategoryIds(categories, useSettingsStore.getState().cookBatchCategoryIds)[0] ??
      undefined;
    useBehaviorStore
      .getState()
      .addBehavior(ingredientName, amountSource?.type ?? 'desirable', undefined, 0, 'rest', categoryId);
    return useBehaviorStore.getState().behaviors.at(-1)?.id;
  };

  const addIngredients = (ids: string[]) => {
    setPickerOpen(false);
    setRows(current => [
      ...current,
      ...ids
        .filter(id => !current.some(row => row.behaviorId === id))
        .map(id => ({ key: uuidv4(), behaviorId: id, amountText: '' })),
    ]);
  };

  const describeIngredient = (behavior: BehaviorEntry, amountText: string): { text: string; warn: boolean } => {
    if (!picked) return { text: 'Pick ingredients that have calculated rates', warn: true };
    if (behavior.categoryId !== picked.category.id) return { text: 'Different category, adds nothing', warn: true };
    const amount = parseDecimalInput(amountText);
    const own = getIngredientTotals(fields, { behavior, amount: amount ?? 0 });
    const keys = Object.keys(own);
    if (keys.length === 0 && (behavior.defaultMetadata == null || Object.keys(behavior.defaultMetadata).length === 0)) {
      return { text: 'No rates saved, adds nothing', warn: true };
    }
    const first =
      calculatedFields.find(field => field.key === shownField?.key) ??
      calculatedFields.find(field => own[field.key] != null);
    if (shownField && own[shownField.key] == null && amount == null)
      return { text: 'Enter the raw amount', warn: false };
    if (!first) return { text: 'Enter the raw amount', warn: false };
    return {
      text: `${Math.round((Number.isFinite(own[first.key]) ? own[first.key] : 0) * 10) / 10}${first.unit ? ` ${first.unit}` : ''}${first.unit?.toLowerCase() === 'kcal' ? '' : ` ${first.label}`}`,
      warn: false,
    };
  };

  const handleSave = () => {
    const trimmedName = name.trim() || (baseBehavior ? stripBatchNameDate(baseBehavior.name) : '');
    if (!trimmedName) {
      Alert.alert('Name it', 'Give the batch a name, like Chicken rice bowl.');
      return;
    }
    if (!picked || !amountSource || !amountField) {
      Alert.alert('Add ingredients', 'Add ingredients from a category with calculated rates, like Food.');
      return;
    }
    if (inputs.length === 0) {
      Alert.alert('Weigh the ingredients', 'Enter the raw amount of at least one ingredient.');
      return;
    }
    if (cooked == null || cooked <= 0) {
      Alert.alert('Cooked weight', 'Enter the weight of all the cooked food (without the pot).');
      return;
    }
    const defaultMetadata: Record<string, number> = { ...rates };
    if (suggestedPortion != null) defaultMetadata[amountField.key] = suggestedPortion;
    const batch = {
      ingredients: inputs.map(({ behavior, amount }) => ({ behaviorId: behavior.id, name: behavior.name, amount })),
      cookedAmount: cooked,
      plannedPortions: portions != null && portions > 0 ? portions : undefined,
      portions: weighedPortions.length > 0 ? weighedPortions : undefined,
      cookedAt: existing?.batch?.cookedAt ?? Date.now(),
      baseBehaviorId,
      recipe: toSavedRecipe(
        steps,
        rows.map(row => row.behaviorId),
      ),
      steps: undefined,
      finishedAt: existing?.batch?.finishedAt,
    };
    const fullName = buildBatchName(trimmedName, batch.cookedAt);
    if (existing) {
      updateBehavior(existing.id, { name: fullName, icon: emoji || undefined, defaultMetadata, batch });
      navigation.goBack();
      return;
    }
    // The base behaviour's running timer (e.g. Chicken Soup) ends here and becomes its log, linked to the batch.
    const baseTime = baseBehaviorId ? useTimerStore.getState().takeRunning(baseBehaviorId, Date.now()) : undefined;
    const id = addBatchBehavior({
      name: fullName,
      icon: emoji || '🍲',
      type: amountSource.type,
      categoryId: picked.category.id,
      metadataAmountFieldKey: amountField.key,
      defaultMetadata,
      batch,
      baseTime,
    });
    useMealBatchDraftStore.getState().clearDraft();
    // With weighed portions, stay on the meal so each portion can be logged from its row.
    if (weighedPortions.length > 0) navigation.replace('MealBatchForm', { behaviorId: id });
    else navigation.replace('BehaviorLog', { behaviorId: id, initialMode: 'log' });
  };

  const basisLabel = `per ${RATE_BASIS}${unit ? ` ${unit}` : ''}`;

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <CueScreenHeader
        title={existing ? 'Edit batch' : 'Cook a meal'}
        showBalance={false}
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 96 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        {!existing && (
          <Button
            onPress={() => setPastOpen(true)}
            accessibilityLabel="Use a past meal as recipe"
          >
            Use a past meal as recipe
          </Button>
        )}
        <View style={styles.nameRow}>
          <EmojiPicker
            value={emoji}
            onChangeText={setEmoji}
            nameHint={name}
            style={styles.emojiInput}
          />
          <TextInput
            style={[styles.input, styles.nameInput]}
            value={name}
            onChangeText={setName}
            placeholder="e.g. Chicken rice bowl"
            placeholderTextColor={Colors.text.faint}
          />
        </View>
        <Text style={styles.hint}>
          Today's date is added to the name, so each batch is its own food you log portions of.
        </Text>

        <View style={styles.section}>
          <CueSectionLabel>Cooked as</CueSectionLabel>
          {baseBehavior ? (
            <>
              <View style={styles.baseRow}>
                <BehaviorIcon
                  behavior={baseBehavior}
                  size={28}
                />
                <View style={styles.baseText}>
                  <Text
                    style={styles.baseName}
                    numberOfLines={1}
                  >
                    {baseBehavior.name}
                  </Text>
                  <Text
                    style={styles.baseSub}
                    numberOfLines={1}
                  >
                    {baseRunning
                      ? 'Timer running, logged when you create'
                      : baseSession?.fromLog
                        ? 'Last cooking session'
                        : baseStop != null
                          ? 'Timer stopped'
                          : 'Not timing'}
                  </Text>
                </View>
                {baseSession != null && (
                  <Text
                    style={styles.baseClock}
                    numberOfLines={1}
                  >
                    {formatClockDuration(baseSession.end - baseSession.start)}
                  </Text>
                )}
                {!baseRunning && (
                  <Button
                    variant="icon"
                    style={styles.tightButton}
                    onPress={() => startIngredientTimer(baseBehavior.id, baseBehavior.name)}
                    accessibilityLabel={`Start timer for ${baseBehavior.name}`}
                  >
                    <Ionicons
                      name="play-circle-outline"
                      size={26}
                      color="#4ade80"
                    />
                  </Button>
                )}
                <Button
                  variant="icon"
                  style={styles.tightButton}
                  onPress={() => setBaseBehaviorId(undefined)}
                  accessibilityLabel="Remove base behavior"
                >
                  <Ionicons
                    name="close"
                    size={20}
                    color={Colors.text.muted}
                  />
                </Button>
              </View>
              {baseSession != null && (
                <CookRaceBar
                  stats={baseRace}
                  elapsedMs={baseSession.end - baseSession.start}
                  running={baseRunning}
                />
              )}
            </>
          ) : (
            <Text style={styles.hint}>
              Optional. Pick the behavior you are cooking this as (like Chicken Soup). Its running timer is logged and
              linked to this meal.
            </Text>
          )}
          <Button
            onPress={() => setBasePickerOpen(true)}
            accessibilityLabel="Choose base behavior"
          >
            {baseBehavior ? 'Change base behavior' : 'Choose base behavior'}
          </Button>
        </View>

        <View style={styles.section}>
          <CueSectionLabel>Ingredients · raw amount</CueSectionLabel>
          {calculatedFields.length > 1 && shownField && (
            <Pressable
              style={styles.macroChip}
              onPress={() => setMacroPickerOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={`Showing ${shownField.label} per ingredient. Tap to choose`}
            >
              <Ionicons
                name="chevron-down"
                size={14}
                color={Colors.text.muted}
              />
              <Text
                style={styles.macroChipText}
                numberOfLines={1}
              >{`Showing ${shownField.label}`}</Text>
            </Pressable>
          )}
          {rows.map((row, rowIndex) => {
            const behavior = behaviors.find(candidate => candidate.id === row.behaviorId);
            const info = behavior
              ? describeIngredient(behavior, row.amountText)
              : { text: 'Deleted behaviour', warn: true };
            return (
              <BatchIngredientRow
                key={row.key}
                name={behavior?.name ?? 'Deleted behaviour'}
                icon={behavior?.icon}
                subtitle={info.text}
                warn={info.warn}
                amountText={row.amountText}
                unit={behavior ? getIngredientUnit(behavior) : unit}
                onChangeAmount={text =>
                  setRows(current => current.map(item => (item.key === row.key ? { ...item, amountText: text } : item)))
                }
                onRemove={() => setRows(current => current.filter(item => item.key !== row.key))}
                canMoveUp={rowIndex > 0}
                canMoveDown={rowIndex < rows.length - 1}
                onMove={direction => setRows(current => moveItem(current, rowIndex, direction))}
                onOpenDetails={
                  behavior ? () => navigation.navigate('BehaviorForm', { behaviorId: behavior.id }) : undefined
                }
                onStartTimer={behavior ? () => startIngredientTimer(behavior.id, behavior.name) : undefined}
              />
            );
          })}
          {rows.length === 0 && (
            <Text style={styles.hint}>Add the foods that went into the pot, then weigh each one raw.</Text>
          )}
          <Button
            onPress={() => setPickerOpen(true)}
            accessibilityLabel="Add ingredients"
          >
            + Ingredients
          </Button>
        </View>

        {cooked != null && cooked > 0 && (
          <View style={styles.section}>
            <CueSectionLabel>Macros</CueSectionLabel>
            <BatchTotalsCard
              fields={calculatedFields}
              totals={totals}
              rates={rates}
              portion={portionValues}
              rateBasisLabel={basisLabel}
              portionLabel={suggestedPortion != null ? `${suggestedPortion}${unit ? ` ${unit}` : ''}` : undefined}
            />
          </View>
        )}

        <RecipeStepsSection
          steps={steps}
          onChangeSteps={setSteps}
          ingredients={ingredientBehaviors.map(behavior => ({
            id: behavior.id,
            name: behavior.name,
            icon: behavior.icon,
          }))}
          baseBehaviorId={baseBehaviorId}
          onStartTimer={startIngredientTimer}
        />

        <View style={styles.section}>
          <CueSectionLabel>Cooked</CueSectionLabel>
          {portionRows.map((portion, index) => (
            <PortionRow
              key={portion.id}
              label={`Portion ${index + 1}`}
              amountText={portion.amountText}
              unit={unit}
              logged={existing?.logs.some(log => log.batchPortionId === portion.id) ?? false}
              done={portion.done === true}
              onToggleDone={() => togglePortionDone(portion.id)}
              onLog={
                existing
                  ? () => {
                      const amount = parseDecimalInput(portion.amountText);
                      navigation.navigate('BehaviorLog', {
                        behaviorId: existing.id,
                        initialMode: 'log',
                        batchPortion: amount != null && amount > 0 ? { portionId: portion.id, amount } : undefined,
                      });
                    }
                  : undefined
              }
              onChangeAmount={text => {
                setCookedEdited(false);
                setPortionRows(current =>
                  current.map(item => (item.id === portion.id ? { ...item, amountText: text } : item)),
                );
              }}
              onRemove={() => setPortionRows(current => current.filter(item => item.id !== portion.id))}
            />
          ))}
          <Button
            onPress={() => {
              setCookedEdited(false);
              setPortionRows(current => [...current, { id: uuidv4(), amountText: '' }]);
            }}
            accessibilityLabel="Add a weighed portion"
          >
            + Portion
          </Button>
          <View style={styles.cookedRow}>
            <View style={styles.cookedField}>
              <Text style={styles.fieldLabel}>{`Cooked weight${unit ? ` (${unit})` : ''}`}</Text>
              <TextInput
                style={styles.input}
                value={shownCookedText}
                onChangeText={text => {
                  setCookedEdited(true);
                  setCookedText(text);
                }}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={Colors.text.faint}
              />
            </View>
            {portionRows.length === 0 && (
              <View style={styles.cookedField}>
                <Text style={styles.fieldLabel}>Planned portions</Text>
                <TextInput
                  style={styles.input}
                  value={portionsText}
                  onChangeText={setPortionsText}
                  keyboardType="decimal-pad"
                  placeholder="optional"
                  placeholderTextColor={Colors.text.faint}
                />
              </View>
            )}
          </View>
          {cookedEdited && autoCooked > 0 && cooked !== autoCooked && (
            <Pressable
              onPress={() => setCookedEdited(false)}
              accessibilityRole="button"
              accessibilityLabel={
                portionsTotal > 0 ? 'Use the total of the portions' : 'Use the total of the ingredients'
              }
            >
              <Text style={styles.link}>
                {`Use total of ${portionsTotal > 0 ? 'portions' : 'ingredients'} (${autoCooked}${unit ? ` ${unit}` : ''})`}
              </Text>
            </Pressable>
          )}
          {rawTotal > 0 && cooked != null && cooked > 0 && cooked !== rawTotal && (
            <Text style={styles.waterLine}>{getWaterChangeText(rawTotal, cooked, unit)}</Text>
          )}
          <Text style={styles.hint}>
            {portionRows.length > 0
              ? `Portions add up to the cooked weight.${existing ? ' Tap Log on a portion to log eating it.' : ' Create the batch, then log each portion from here.'} `
              : !cookedEdited && rawTotal > 0
                ? 'Filled from the ingredients. Type the weighed cooked weight, or add weighed portions. '
                : ''}
            Weigh the cooked food without the pot, so water lost or soaked up while cooking is already counted.
          </Text>
        </View>

        {!existing && (
          <Button
            variant="danger"
            onPress={discardDraft}
            accessibilityLabel="Discard this meal"
          >
            Discard this meal
          </Button>
        )}
        {existing && <Text style={styles.hint}>Saving recalculates the macros of portions you already logged.</Text>}
      </ScrollView>

      <StackBehaviorPickerModal
        visible={pickerOpen}
        excludeIds={rows.map(row => row.behaviorId)}
        onClose={() => setPickerOpen(false)}
        onPickMany={addIngredients}
        onCreate={createIngredient}
      />
      <View
        style={[styles.fab, { bottom: 12 + insets.bottom }]}
        pointerEvents="box-none"
      >
        <AddBehaviorFab
          label={existing ? 'Save batch' : 'Create batch'}
          icon="checkmark"
          collapsed={fabCollapsed}
          onPress={handleSave}
        />
      </View>
      <View
        style={[styles.timerPills, { bottom: 76 + insets.bottom }]}
        pointerEvents="box-none"
      >
        <RunningTimerPill onPress={() => navigation.navigate('Timer')} />
      </View>
      <PastMealPickerModal
        visible={pastOpen}
        onSelect={usePastMeal}
        onClose={() => setPastOpen(false)}
      />
      <MacroPickerModal
        visible={macroPickerOpen}
        fields={calculatedFields}
        selectedKey={shownField?.key}
        onSelect={key => {
          setShownKey(key);
          setMacroPickerOpen(false);
        }}
        onClose={() => setMacroPickerOpen(false)}
      />
      <StackBehaviorPickerModal
        visible={basePickerOpen}
        excludeIds={[]}
        onClose={() => setBasePickerOpen(false)}
        onPick={id => {
          setBasePickerOpen(false);
          setBaseBehaviorId(id);
          // Copy the base behaviour's name unless the meal already has its own.
          const picked = behaviors.find(behavior => behavior.id === id);
          if (picked && (name.trim() === '' || name.trim() === baseBehavior?.name)) setName(picked.name);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  content: { gap: 18, paddingHorizontal: 16 },
  fab: { position: 'absolute', right: 16 },
  timerPills: { position: 'absolute', left: 0, right: 0 },
  section: { gap: 9 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: {
    height: 46,
    color: Colors.text.primary,
    backgroundColor: Colors.bg.input,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 0,
    fontSize: 15,
  },
  emojiInput: { width: 56, height: 46, borderRadius: 10 },
  nameInput: { flex: 1, fontSize: 17, fontWeight: '600' },
  waterLine: { color: Colors.text.muted, fontSize: 12 },
  link: { color: '#4ade80', fontSize: 12, fontWeight: '600' },
  hint: { color: Colors.text.faint, fontSize: 12, lineHeight: 17 },
  macroChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: Colors.bg.input,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  macroChipText: { color: Colors.text.muted, fontSize: 12, fontWeight: '600', flexShrink: 0 },
  tightButton: { minWidth: 36, paddingHorizontal: 2 },
  baseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingVertical: 8,
    paddingLeft: 10,
    paddingRight: 4,
  },
  baseText: { flex: 1, minWidth: 0 },
  baseName: { color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
  baseClock: { color: '#4ade80', fontSize: 16, fontWeight: '700', flexShrink: 0, minWidth: 56, textAlign: 'right' },
  baseSub: { color: Colors.text.muted, fontSize: 11, marginTop: 1 },
  cookedRow: { flexDirection: 'row', gap: 10 },
  cookedField: { flex: 1, gap: 4 },
  fieldLabel: { color: Colors.text.muted, fontSize: 11, fontWeight: '600' },
});
