import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, type TextInput as RNTextInput, ScrollView, StyleSheet, View } from 'react-native';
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
import { useDiscardGuard, useFormChanged } from '../../hooks/use-discard-guard';
import { useFabCollapse } from '../../hooks/use-fab-collapse';
import { useBehaviorStore } from '../../store/behavior-store';
import {
  type DraftIngredient,
  type DraftPortion,
  EMPTY_MEAL_BATCH_DRAFT,
  useMealBatchDraftStore,
} from '../../store/meal-batch-draft-store';
import { type MealFormSection as MealSectionKey, useMealFormUiStore } from '../../store/meal-form-ui-store';
import { useSettingsStore } from '../../store/settings-store';
import { useTimerStore } from '../../store/timer-store';
import type { BehaviorEntry } from '../../types/behavior';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { getCookBatchCategoryIds } from '../../utils/cook-batch-utils';
import { getCookRaceStats, getCookSessionTotals } from '../../utils/cook-race-utils';
import {
  buildBatchName,
  formatMacroLine,
  getBatchRates,
  getIngredientTotals,
  getPortionRunEnds,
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
import { roundTo2 } from '../../utils/number-utils';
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
import { CookRaceBar } from './components/cook-race-bar';
import { CookSessionList } from './components/cook-session-list';
import { IngredientLogPickerModal } from './components/ingredient-log-picker-modal';
import { MacroPickerModal } from './components/macro-picker-modal';
import { MacroSummary } from './components/macro-summary';
import { MealFormSection } from './components/meal-form-section';
import { MealFormTabs } from './components/meal-form-tabs';
import { MealLayoutToggle } from './components/meal-layout-toggle';
import { PastMealPickerModal } from './components/past-meal-picker-modal';
import { PortionRow } from './components/portion-row';
import { RecipeStepsSection } from './components/recipe-steps-section';
import { SectionAction } from './components/section-action';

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
          logId: ingredient.logId,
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
  const [steps, setSteps] = useState<DraftStep[]>(() => {
    const saved: DraftStep[] = existing
      ? getRecipeSteps(existing.batch, uuidv4)
      : (initial?.steps ?? (initial?.stepsText ? parseStepsText(initial.stepsText, uuidv4) : []));
    // Steps with no ingredients yet (like converted old notes) get them from their text.
    const options = rows.flatMap(row => {
      const behavior = behaviors.find(candidate => candidate.id === row.behaviorId);
      return behavior ? [{ id: behavior.id, name: behavior.name }] : [];
    });
    return saved.map(step => (step.ingredientIds == null ? autoAssignIngredients([step], options)[0] : step));
  });
  const changed = useFormChanged([
    name.trim(),
    emoji,
    rows,
    cookedText,
    cookedEdited,
    portionsText,
    baseBehaviorId,
    steps,
    // Crossing a portion off is saved right away
    portionRows.map(({ id, amountText }) => [id, amountText]),
  ]);
  // A new meal keeps itself as a draft, so only editing a saved one can lose something.
  const leave = useDiscardGuard(existing != null && changed);
  const [pastOpen, setPastOpen] = useState(false);
  const layout = useMealFormUiStore(state => state.layout);
  const tab = useMealFormUiStore(state => state.tab);
  const openSections = useMealFormUiStore(state => state.open);
  const [ingEditing, setIngEditing] = useState(false);
  const [stepsEditing, setStepsEditing] = useState(false);
  const nameInputRef = useRef<RNTextInput>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [basePickerOpen, setBasePickerOpen] = useState(false);
  const [logPickerRowKey, setLogPickerRowKey] = useState<string>();
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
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
  const baseTotals = useMemo(
    () =>
      getCookSessionTotals(baseBehavior?.logs ?? [], {
        batchId: existing?.id,
        cookTimestamp: baseSession?.start ?? existing?.batch?.cookedAt ?? now,
        dayCutoffHour,
        liveMs: baseSession && !baseSession.fromLog ? baseSession.end - baseSession.start : 0,
      }),
    [baseBehavior, baseSession, existing?.id, existing?.batch?.cookedAt, dayCutoffHour, now],
  );
  const baseRace = useMemo(
    () => (baseSession ? getCookRaceStats(baseBehavior?.logs ?? [], baseSession.start, dayCutoffHour) : {}),
    [baseSession, baseBehavior, dayCutoffHour],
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

  /** The base behaviour's timer starts in the background: it shows as a pill here (and over other apps). */
  const startBaseTimer = (id: string, timerName: string) => {
    useTimerStore.getState().start(id, Date.now(), timerName || undefined);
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

  const logPickerRow = rows.find(row => row.key === logPickerRowKey);

  const inputs = rows.flatMap(row => {
    const behavior = behaviors.find(candidate => candidate.id === row.behaviorId);
    const amount = parseDecimalInput(row.amountText);
    return behavior && amount != null ? [{ behavior, amount, logId: row.logId }] : [];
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

  const createBaseBehavior = (baseName: string): string | undefined => {
    useBehaviorStore.getState().addBehavior(baseName, 'desirable');
    return useBehaviorStore.getState().behaviors.at(-1)?.id;
  };

  const addIngredients = (ids: string[]) => {
    setPickerOpen(false);
    setRows(current => [...current, ...ids.map(id => ({ key: uuidv4(), behaviorId: id, amountText: '' }))]);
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
      ingredients: inputs.map(({ behavior, amount, logId }) => ({
        behaviorId: behavior.id,
        name: behavior.name,
        amount,
        ...(logId ? { logId } : {}),
      })),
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
      leave();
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
  const dateSuffix = buildBatchName('', existing?.batch?.cookedAt ?? Date.now()).trim();
  const doneSteps = steps.filter(step => step.done).length;
  const eatenPortions = portionRows.filter(
    row => row.done || existing?.logs.some(log => log.batchPortionId === row.id),
  ).length;
  const portionAmounts = portionRows.map(row => parseDecimalInput(row.amountText) ?? undefined);
  const portionRunEnds = getPortionRunEnds(portionAmounts);
  const stepIngredients = ingredientBehaviors.map(behavior => ({
    id: behavior.id,
    name: behavior.name,
    icon: behavior.icon,
  }));
  const isOpen = (section: MealSectionKey) => layout === 'tabs' || openSections.includes(section);
  const showSection = (section: MealSectionKey) =>
    layout === 'fold' || tab === section || (section === 'macros' && tab === 'ingredients');
  const toggle = (section: MealSectionKey) => () => useMealFormUiStore.getState().toggleOpen(section);
  const firstRate = calculatedFields.find(field => rates[field.key] != null);

  const macroChip =
    calculatedFields.length > 1 && shownField ? (
      <Pressable
        style={styles.macroChip}
        onPress={() => setMacroPickerOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Showing ${shownField.label} per ingredient. Tap to choose`}
      >
        <Text
          style={styles.macroChipText}
          numberOfLines={1}
        >{`Showing ${shownField.label}`}</Text>
        <Ionicons
          name="chevron-down"
          size={13}
          color={Colors.text.muted}
        />
      </Pressable>
    ) : null;

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <CueScreenHeader
        title={existing ? 'Edit batch' : 'Cook a meal'}
        showBalance={false}
        right={<MealLayoutToggle />}
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 96 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
        onScroll={onScroll}
        scrollEventThrottle={16}
        stickyHeaderIndices={layout === 'tabs' ? [2] : undefined}
      >
        <View style={styles.nameBlock}>
          <View style={styles.nameRow}>
            <EmojiPicker
              value={emoji}
              onChangeText={setEmoji}
              nameHint={name}
              style={styles.emojiInput}
            />
            <Pressable
              style={[styles.input, styles.nameBox]}
              onPress={() => nameInputRef.current?.focus()}
              accessibilityLabel="Meal name"
            >
              <TextInput
                ref={nameInputRef}
                style={styles.nameInput}
                value={name}
                onChangeText={setName}
                placeholder="e.g. Chicken rice bowl"
                placeholderTextColor={Colors.text.faint}
              />
              <Text
                style={styles.nameDate}
                numberOfLines={1}
              >{` ${dateSuffix}`}</Text>
            </Pressable>
          </View>
          {!existing && (
            <Pressable
              onPress={() => setPastOpen(true)}
              hitSlop={6}
              accessibilityRole="button"
            >
              <Text style={styles.link}>Copy a past meal as the recipe</Text>
            </Pressable>
          )}
        </View>

        <View style={styles.section}>
          <CueSectionLabel>Cooked as</CueSectionLabel>
          {baseBehavior ? (
            <View style={styles.baseCard}>
              <View style={styles.baseRow}>
                <BehaviorIcon
                  behavior={baseBehavior}
                  size={26}
                />
                <View style={styles.baseText}>
                  <Text
                    style={styles.baseName}
                    numberOfLines={1}
                  >
                    {baseBehavior.name}
                  </Text>
                  {(baseRunning || baseStop != null) && (
                    <Text
                      style={styles.baseSub}
                      numberOfLines={1}
                    >
                      {baseRunning ? 'Logged when you create' : 'Timer stopped'}
                    </Text>
                  )}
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
                    onPress={() => startBaseTimer(baseBehavior.id, baseBehavior.name)}
                    accessibilityLabel={`Start timer for ${baseBehavior.name}`}
                  >
                    <Ionicons
                      name="stopwatch-outline"
                      size={22}
                      color="#4ade80"
                    />
                  </Button>
                )}
                <SectionAction
                  label="Change"
                  onPress={() => setBasePickerOpen(true)}
                  accessibilityLabel="Change base behavior"
                />
                <Button
                  variant="icon"
                  style={styles.tightButton}
                  onPress={() => setBaseBehaviorId(undefined)}
                  accessibilityLabel="Remove base behavior"
                >
                  <Ionicons
                    name="close"
                    size={18}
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
              <CookSessionList
                logs={baseBehavior.logs}
                totals={baseTotals}
                batchId={existing?.id}
              />
            </View>
          ) : (
            <Pressable
              style={[styles.baseCard, styles.baseEmpty]}
              onPress={() => setBasePickerOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Choose base behavior"
            >
              <Ionicons
                name="add-circle-outline"
                size={20}
                color="#4ade80"
              />
              <Text style={styles.baseEmptyText}>Choose what you're cooking (optional, times it)</Text>
            </Pressable>
          )}
        </View>

        {layout === 'tabs' ? (
          <MealFormTabs
            counts={{
              ingredients: String(rows.length),
              recipe: `${doneSteps}/${steps.length}`,
              portions: `${eatenPortions}/${portionRows.length}`,
            }}
          />
        ) : (
          <View />
        )}

        {showSection('ingredients') && (
          <MealFormSection
            layout={layout}
            title={layout === 'tabs' ? 'Ingredients · raw' : 'Ingredients'}
            summary={`${rows.length} · ${rawTotal}${unit ? ` ${unit}` : ''} raw`}
            open={isOpen('ingredients')}
            onToggle={toggle('ingredients')}
            above={macroChip}
            actions={
              <>
                <SectionAction
                  label="Reorder"
                  active={ingEditing}
                  onPress={() => setIngEditing(current => !current)}
                />
                <SectionAction
                  label="+ Add"
                  onPress={() => setPickerOpen(true)}
                  accessibilityLabel="Add ingredients"
                />
              </>
            }
          >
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
                    setRows(current =>
                      current.map(item => (item.key === row.key ? { ...item, amountText: text } : item)),
                    )
                  }
                  editing={ingEditing}
                  isFirst={rowIndex === 0}
                  isLast={rowIndex === rows.length - 1}
                  onMove={direction => setRows(current => moveItem(current, rowIndex, direction))}
                  onRemove={() => setRows(current => current.filter(item => item.key !== row.key))}
                  onOpenDetails={
                    behavior ? () => navigation.navigate('BehaviorForm', { behaviorId: behavior.id }) : undefined
                  }
                  onPickLog={behavior && behavior.logs.length > 0 ? () => setLogPickerRowKey(row.key) : undefined}
                  logLinked={row.logId != null}
                />
              );
            })}
            {rows.length === 0 && (
              <Text style={styles.empty}>Add the foods that went into the pot, then weigh each one raw.</Text>
            )}
          </MealFormSection>
        )}

        {showSection('macros') && (
          <MealFormSection
            layout={layout}
            title="Macros"
            summary={
              firstRate
                ? `${roundTo2(rates[firstRate.key])}${firstRate.unit ? ` ${firstRate.unit}` : ''} ${basisLabel}`
                : undefined
            }
            open={isOpen('macros')}
            onToggle={toggle('macros')}
          >
            <MacroSummary
              fields={calculatedFields}
              totals={totals}
              rates={rates}
              portion={portionValues}
              rateBasisLabel={basisLabel}
              portionLabel={suggestedPortion != null ? `${suggestedPortion}${unit ? ` ${unit}` : ''}` : undefined}
            />
          </MealFormSection>
        )}

        {showSection('recipe') && (
          <MealFormSection
            layout={layout}
            title="Recipe"
            summary={`${doneSteps} of ${steps.length} done`}
            open={isOpen('recipe')}
            onToggle={toggle('recipe')}
            actions={
              <>
                <SectionAction
                  label="Edit"
                  active={stepsEditing}
                  onPress={() => setStepsEditing(current => !current)}
                  accessibilityLabel="Edit steps"
                />
                <SectionAction
                  label="+ Step"
                  onPress={() => {
                    setSteps(current => [...current, { id: uuidv4(), text: '' }]);
                    setStepsEditing(true);
                  }}
                  accessibilityLabel="Add step"
                />
              </>
            }
          >
            <RecipeStepsSection
              steps={steps}
              onChangeSteps={setSteps}
              ingredients={stepIngredients}
              editing={stepsEditing}
            />
          </MealFormSection>
        )}

        {showSection('portions') && (
          <MealFormSection
            layout={layout}
            title="Portions"
            summary={
              portionRows.length > 0
                ? `${eatenPortions} of ${portionRows.length} eaten · ${cooked ?? 0}${unit ? ` ${unit}` : ''}`
                : `Cooked ${cooked ?? 0}${unit ? ` ${unit}` : ''}`
            }
            open={isOpen('portions')}
            onToggle={toggle('portions')}
            actions={
              <SectionAction
                label="+ Portion"
                onPress={() => {
                  setCookedEdited(false);
                  setPortionRows(current => [...current, { id: uuidv4(), amountText: '' }]);
                }}
                accessibilityLabel="Add a weighed portion"
              />
            }
          >
            {portionRows.map((portion, index) => {
              const amount = portionAmounts[index];
              return (
                <PortionRow
                  key={portion.id}
                  label={`Portion ${index + 1}`}
                  amountText={portion.amountText}
                  unit={unit}
                  logged={existing?.logs.some(log => log.batchPortionId === portion.id) ?? false}
                  done={portion.done === true}
                  onToggleDone={() => togglePortionDone(portion.id)}
                  footer={
                    portionRunEnds[index] && amount != null && cooked != null && cooked > 0
                      ? formatMacroLine(calculatedFields, getPortionValues(totals, cooked, amount))
                      : undefined
                  }
                  onLog={
                    existing
                      ? () =>
                          navigation.navigate('BehaviorLog', {
                            behaviorId: existing.id,
                            initialMode: 'log',
                            batchPortion: amount != null && amount > 0 ? { portionId: portion.id, amount } : undefined,
                          })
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
              );
            })}
            <View style={styles.totalBlock}>
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Cooked weight</Text>
                <View style={styles.amountBox}>
                  <TextInput
                    style={styles.amountInput}
                    value={shownCookedText}
                    onChangeText={text => {
                      setCookedEdited(true);
                      setCookedText(text);
                    }}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={Colors.text.faint}
                    selectTextOnFocus
                  />
                  {unit ? <Text style={styles.amountUnit}>{unit}</Text> : null}
                </View>
              </View>
              {portionRows.length === 0 && (
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Planned portions</Text>
                  <View style={styles.amountBox}>
                    <TextInput
                      style={styles.amountInput}
                      value={portionsText}
                      onChangeText={setPortionsText}
                      keyboardType="decimal-pad"
                      placeholder="–"
                      placeholderTextColor={Colors.text.faint}
                    />
                  </View>
                </View>
              )}
              {rawTotal > 0 && cooked != null && cooked > 0 && cooked !== rawTotal && (
                <Text style={styles.waterLine}>{getWaterChangeText(rawTotal, cooked, unit)}</Text>
              )}
              {cookedEdited && autoCooked > 0 && cooked !== autoCooked && (
                <Pressable
                  onPress={() => setCookedEdited(false)}
                  accessibilityRole="button"
                >
                  <Text style={styles.link}>
                    {`Use total of ${portionsTotal > 0 ? 'portions' : 'ingredients'} (${autoCooked}${unit ? ` ${unit}` : ''})`}
                  </Text>
                </Pressable>
              )}
              <Text style={styles.hint}>
                {portionRows.length > 0
                  ? existing
                    ? 'Portions add up to the cooked weight. Tap Log on a portion when you eat it.'
                    : 'Portions add up to the cooked weight. Create the batch, then log each portion here.'
                  : 'Weigh the cooked food without the pot, or add each weighed portion.'}
              </Text>
            </View>
          </MealFormSection>
        )}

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
        excludeIds={[]}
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
      <IngredientLogPickerModal
        behavior={logPickerRow ? behaviors.find(candidate => candidate.id === logPickerRow.behaviorId) : undefined}
        selectedLogId={logPickerRow?.logId}
        onClose={() => setLogPickerRowKey(undefined)}
        onSelect={(log, logAmount) => {
          setRows(current =>
            current.map(item => {
              if (item.key !== logPickerRowKey) return item;
              if (!log) return { ...item, logId: undefined };
              const amountText =
                item.amountText.trim() === '' && logAmount != null ? String(logAmount) : item.amountText;
              return { ...item, logId: log.id, amountText };
            }),
          );
          setLogPickerRowKey(undefined);
        }}
      />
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
        onCreate={createBaseBehavior}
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
  content: { gap: 14, paddingHorizontal: 16 },
  fab: { position: 'absolute', right: 16 },
  timerPills: { position: 'absolute', left: 0, right: 0 },
  section: { gap: 8 },
  nameBlock: { gap: 8 },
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
  emojiInput: { width: 52, height: 46, borderRadius: 10 },
  nameBox: { flex: 1, flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  nameInput: {
    flexShrink: 1,
    minWidth: 40,
    color: Colors.text.primary,
    fontSize: 17,
    fontWeight: '600',
    padding: 0,
    height: 46,
  },
  nameDate: { flexShrink: 0, color: Colors.text.faint, fontSize: 17, fontWeight: '500' },
  waterLine: { color: Colors.text.muted, fontSize: 12 },
  link: { color: '#4ade80', fontSize: 12, fontWeight: '600' },
  hint: { color: Colors.text.faint, fontSize: 12, lineHeight: 17 },
  empty: { color: Colors.text.faint, fontSize: 13, padding: 12 },
  macroChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: Colors.bg.input,
    borderRadius: 14,
    paddingHorizontal: 10,
    minHeight: 28,
  },
  macroChipText: { color: Colors.text.muted, fontSize: 12, fontWeight: '600', flexShrink: 0 },
  tightButton: { minWidth: 32, paddingHorizontal: 2 },
  baseCard: {
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingVertical: 8,
    paddingLeft: 10,
    paddingRight: 6,
    gap: 6,
  },
  baseRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  baseEmpty: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 50 },
  baseEmptyText: { flex: 1, color: Colors.text.muted, fontSize: 13 },
  baseText: { flex: 1, minWidth: 0 },
  baseName: { color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
  baseClock: { color: '#4ade80', fontSize: 16, fontWeight: '700', flexShrink: 0, minWidth: 56, textAlign: 'right' },
  baseSub: { color: Colors.text.muted, fontSize: 11, marginTop: 1 },
  totalBlock: { padding: 12, gap: 8, borderTopWidth: 1, borderTopColor: Colors.border.default },
  totalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  totalLabel: { color: Colors.text.primary, fontSize: 15, fontWeight: '700', flexShrink: 0 },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.bg.input,
    borderRadius: 8,
    paddingHorizontal: 8,
    flexShrink: 0,
  },
  amountInput: {
    minWidth: 60,
    height: 36,
    color: Colors.text.primary,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'right',
    padding: 0,
  },
  amountUnit: { color: Colors.text.muted, fontSize: 11 },
});
