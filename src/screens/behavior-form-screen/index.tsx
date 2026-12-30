import type { RouteProp } from '@react-navigation/native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { TextInput as RNTextInput } from 'react-native';
import { Keyboard, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { AppUsage } from '../../../modules/app-usage';
import { BackButton } from '../../components/back-button';
import { Button } from '../../components/button';
import { CategoryPicker } from '../../components/category-picker';
import { CheckboxRow } from '../../components/checkbox-row';
import { CooldownIcon } from '../../components/cooldown-icon';
import { CueSectionLabel } from '../../components/cues/cue-section-label';
import { EmojiPicker } from '../../components/emoji-picker';
import { SafeAreaView } from '../../components/safe-area-view';
import { ScreenTitle } from '../../components/screen-title';
import { Text, TextInput } from '../../components/text';
import { useBehaviorAutomationForm } from '../../hooks/use-behavior-automation-form';
import { useDiscardGuard } from '../../hooks/use-discard-guard';
import { resyncReminders } from '../../hooks/use-reminder-engine';
import { useStarMoneyMultipliersForm } from '../../hooks/use-star-money-multipliers-form';
import { useStarThresholdsForm } from '../../hooks/use-star-thresholds-form';
import { useIsLandscape, useIsWide, useMeasuredWidth } from '../../hooks/use-wide-layout';
import { useXPDecayForm } from '../../hooks/use-xp-decay-form';
import { useBehaviorStore } from '../../store/behavior-store';
import { useCravingsStore } from '../../store/cravings-store';
import { useSettingsStore } from '../../store/settings-store';
import type { BehaviorEntry, BehaviorRestTimer, BehaviorType } from '../../types/behavior';
import type { RootStackParamList } from '../../types/navigation';
import { syncAppUsage } from '../../utils/app-usage-sync';
import {
  getAppFormFill,
  getAutoTrackApp,
  getAutoTrackSite,
  getAutoTrackStopped,
  getSiteFallbackName,
  getSiteFaviconUri,
  normalizeSiteDomain,
} from '../../utils/app-usage-utils';
import { getBehaviorFormKey } from '../../utils/behavior-form-sync-utils';
import { getGroupKey, normalizeGroupName } from '../../utils/behavior-group-utils';
import { Colors } from '../../utils/colors';
import { getCooldownNotifyDefault } from '../../utils/cooldown-notification-utils';
import { LEGACY_LOG_XP } from '../../utils/log-utils';
import {
  DEFAULT_METADATA_RATE_BASIS,
  getAmountMetadataFields,
  getMetadataRateBasis,
  getSelectedAmountMetadataField,
  NO_AMOUNT_FIELD_KEY,
  parseDecimalInput,
  resolveMetadataRateBasis,
} from '../../utils/metadata-calculation-utils';
import { getMoneyRewardAmount, parseVndInput, sanitizeVndInput } from '../../utils/money-utils';
import { requestNotificationPermission } from '../../utils/reminder-notifications';
import { requestPlaceTaskPermissions } from '../../utils/reminder-permissions';
import { FORM_CONTENT_MAX } from '../../utils/wide-layout-utils';
import { earnsByHoursTarget } from '../../utils/xp-utils';
import { AutoLogPlacesField } from './components/auto-log-places-field';
import { AutoTrackAppField } from './components/auto-track-app-field';
import { AutoTrackSiteField } from './components/auto-track-site-field';
import { BehaviorGroupField } from './components/behavior-group-field';
import { BehaviorMetadataEditor } from './components/behavior-metadata-editor';
import { BehaviorMusclesField } from './components/behavior-muscles-field';
import { BehaviorRestTimerField } from './components/behavior-rest-timer-field';
import { BehaviorTypePicker } from './components/behavior-type-picker';
import type { CooldownUnit } from './components/cooldown-input';
import { CooldownInput } from './components/cooldown-input';
import { CooldownTypeToggle } from './components/cooldown-type-toggle';
import { CravingAlternativesField } from './components/craving-alternatives-field';
import { MoneyRewardInput } from './components/money-reward-input';
import { QueueNextField } from './components/queue-next-field';
import { SimilarBehaviorsList } from './components/similar-behaviors-list';
import { StarMoneyMultipliersFormField } from './components/star-money-multipliers-form-field';
import { StarThresholdsFormField } from './components/star-thresholds-form-field';
import { SubBehaviorsField } from './components/sub-behaviors-field';
import { XPDecayInput } from './components/xp-decay-input';

function iconFromStore(icon: BehaviorEntry['icon']): string {
  if (!icon) return '';
  if (typeof icon === 'object' && 'uri' in icon) return icon.uri;
  return icon;
}

function iconForStore(raw: string): BehaviorEntry['icon'] | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  return trimmed.startsWith('http://') || trimmed.startsWith('https://') ? { uri: trimmed } : trimmed;
}

const IS_WEB = process.env.EXPO_OS === 'web';

export function BehaviorFormScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'BehaviorForm'>>();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {
    behaviorId,
    defaultCategoryId,
    defaultXpEnabled,
    defaultDurationXpEnabled,
    selectedCategoryId,
    defaultName,
    defaultType,
    defaultSiteDomain,
  } = route.params ?? {};

  const behavior = useBehaviorStore(
    useCallback(state => (behaviorId ? state.behaviors.find(b => b.id === behaviorId) : undefined), [behaviorId]),
  );
  const behaviorFormKey = useMemo(() => getBehaviorFormKey(behavior), [behavior]);
  const categories = useBehaviorStore(state => state.categories);

  const isEdit = behavior != null;
  const nameRef = useRef<RNTextInput>(null);
  const skipInitialHydration = useRef(behavior != null);
  const appliedSelectedCategoryIdRef = useRef<string | undefined>(undefined);

  const [name, setName] = useState(
    () => behavior?.name ?? defaultName ?? (defaultSiteDomain ? getSiteFallbackName(defaultSiteDomain) : ''),
  );
  const [icon, setIcon] = useState(() =>
    behavior || !defaultSiteDomain ? iconFromStore(behavior?.icon) : getSiteFaviconUri(defaultSiteDomain),
  );
  const [opened] = useState({ name, icon });
  const nameNow = useRef(name);
  nameNow.current = name;
  const iconNow = useRef(icon);
  iconNow.current = icon;
  const [categoryId, setCategoryId] = useState<string | undefined>(behavior ? behavior.categoryId : defaultCategoryId);
  const handleCategoryChange = (id: string | undefined | null) => setCategoryId(id ?? undefined);
  const [emojiKeyboardOpen, setEmojiKeyboardOpen] = useState(false);
  const [isPrivate, setIsPrivate] = useState(() => behavior?.private ?? false);
  const [group, setGroup] = useState(() => behavior?.group ?? '');
  const [subs, setSubs] = useState(() => behavior?.subBehaviors ?? []);
  const groupEmojis = useBehaviorStore(s => s.groupEmojis);
  const savedGroupEmoji = groupEmojis?.[getGroupKey(group) ?? ''] ?? '';
  /** Emoji picked here for the group. Undefined = untouched, so it follows the typed group's saved emoji. */
  const [groupEmojiDraft, setGroupEmojiDraft] = useState<string>();
  const groupEmoji = groupEmojiDraft ?? savedGroupEmoji;
  // Existing behaviors inherit their saved state; new behaviors can receive route-specific defaults.
  const [xpEnabled, setXpEnabled] = useState(() =>
    behavior ? behavior.xpEnabled === true : defaultXpEnabled === true,
  );
  const [durationXpEnabled, setDurationXpEnabled] = useState(() =>
    behavior ? behavior.durationXpEnabled === true : defaultDurationXpEnabled === true,
  );
  const [flatXpEnabled, setFlatXpEnabled] = useState(() => behavior?.flatLogXp != null);
  const [flatXpText, setFlatXpText] = useState(() => String(behavior?.flatLogXp ?? LEGACY_LOG_XP));
  const [hideTotalXp, setHideTotalXp] = useState(() => behavior?.hideTotalXp === true);
  const [wakeBonus, setWakeBonus] = useState(() => behavior?.wakeBonusOff !== true);
  const moneyRewardsEnabled = useSettingsStore(s => s.moneyRewardsEnabled);
  const [moneyReward, setMoneyReward] = useState(() => behavior?.type !== 'neutral' && behavior?.moneyReward != null);
  const [moneyRewardAmount, setMoneyRewardAmount] = useState(() =>
    String(
      getMoneyRewardAmount(
        behavior?.moneyReward,
        behavior ? behavior.durationXpEnabled === true : defaultXpEnabled === true && defaultDurationXpEnabled === true,
      ),
    ),
  );
  const [moneyRewardAmountTouched, setMoneyRewardAmountTouched] = useState(() => behavior?.moneyReward != null);
  const [type, setType] = useState<BehaviorType>(behavior?.type ?? defaultType ?? 'neutral');
  const savedAlternativeIds = useCravingsStore(state => (behaviorId ? state.alternatives[behaviorId] : undefined));
  const [alternativeIds, setAlternativeIds] = useState<string[]>(() => savedAlternativeIds ?? []);
  const [cooldownMinutes, setCooldownMinutes] = useState(() => behavior?.cooldownMinutes || 0);
  const [cooldownType, setCooldownType] = useState<'rest' | 'limit'>(() => behavior?.cooldownType || 'rest');
  const [cooldownUnit, setCooldownUnit] = useState<CooldownUnit | undefined>(() => behavior?.cooldownUnit);
  const [cooldownEnabled, setCooldownEnabled] = useState(
    () => behavior?.cooldownEnabled ?? !!behavior?.cooldownMinutes,
  );
  // Undefined = follow the type's default (on for a rest, off for a limit)
  const [cooldownNotify, setCooldownNotify] = useState(() => behavior?.cooldownNotify);
  const cooldownNotifyOn = cooldownNotify ?? getCooldownNotifyDefault(cooldownType);
  const [timerLevelBar, setTimerLevelBar] = useState(() => behavior?.timerLevelBarOff !== true);
  const [rankUpNotify, setRankUpNotify] = useState(() => behavior?.rankUpNotifyOff !== true);
  const toggleWithPermission = (on: boolean, set: (on: boolean) => void) => {
    set(on);
    if (on) requestNotificationPermission().catch(() => undefined);
  };
  const handleCooldownToggle = () => setCooldownEnabled(v => !v);
  const [restTimer, setRestTimer] = useState<BehaviorRestTimer | undefined>(() => behavior?.restTimer);
  const [muscles, setMuscles] = useState<BehaviorEntry['muscles']>(() => behavior?.muscles);
  const [behaviorDefaultMetadata, setBehaviorDefaultMetadata] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(behavior?.defaultMetadata ?? {}).map(([k, v]) => [k, String(v)])),
  );
  const [metadataAmountFieldKey, setMetadataAmountFieldKey] = useState<string | undefined>(
    () => behavior?.metadataAmountFieldKey,
  );
  const [rateBasisInput, setRateBasisInput] = useState(() => String(getMetadataRateBasis(behavior)));
  const [autoTrackEnabled, setAutoTrackEnabled] = useState(() => behavior?.autoTrackApp != null);
  const [autoTrackPick, setAutoTrackPick] = useState<{ packageName: string; label: string } | undefined>(
    () => behavior?.autoTrackApp,
  );
  const [siteTrackEnabled, setSiteTrackEnabled] = useState(
    () => behavior?.autoTrackSite != null || (!behavior && Boolean(defaultSiteDomain)),
  );
  const [siteDomain, setSiteDomain] = useState(
    () => behavior?.autoTrackSite?.domain ?? (behavior ? '' : (defaultSiteDomain ?? '')),
  );
  const appFilled = useRef<{ name?: string; icon?: string }>({});
  const enableDurationXp = () => {
    // Auto-tracked logs are timed sessions, so turn on both Track duration and Track XP (each can be switched off).
    setXpEnabled(true);
    setDurationXpEnabled(true);
  };
  const handleAutoTrackAppChange = async (app: { packageName: string; label: string }) => {
    setAutoTrackPick(app);
    enableDurationXp();
    const iconUri = await AppUsage?.getAppIcon?.(app.packageName).catch(() => null);
    const fill = getAppFormFill(app, { name: nameNow.current, icon: iconNow.current }, iconUri, appFilled.current);
    appFilled.current = { ...appFilled.current, ...fill };
    if (fill.name) setName(fill.name);
    if (fill.icon) setIcon(fill.icon);
  };
  const handleSiteTrackToggle = () => {
    if (!siteTrackEnabled) enableDurationXp();
    setSiteTrackEnabled(v => !v);
  };
  const normalizedSiteDomain = siteTrackEnabled ? normalizeSiteDomain(siteDomain) : '';
  const siteDomainInvalid = siteTrackEnabled && !normalizedSiteDomain;
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const [width, onLayout] = useMeasuredWidth();
  // Wide windows: what the behaviour is on the left; how it tracks (cooldown, stars, XP…) on the right.
  const twoPane = landscape;
  const capped = wide ? styles.capped : undefined;
  const parsedFlatXp = parseDecimalInput(flatXpText);
  // Kept while duration or XP is off, so old timed logs don't jump back to 1 XP per minute.
  const flatXpInvalid = flatXpEnabled && !(parsedFlatXp != null && parsedFlatXp >= 0);
  const flatLogXpToSave = flatXpEnabled ? Math.max(0, parsedFlatXp ?? LEGACY_LOG_XP) : undefined;
  const moneyRewardDurationBased = durationXpEnabled;
  const handleDurationXpToggle = () => {
    const nextEnabled = !durationXpEnabled;
    setDurationXpEnabled(nextEnabled);
    handleXpDecayTrackDurationChange(nextEnabled);
    if (nextEnabled && moneyReward && !moneyRewardAmountTouched) {
      setMoneyRewardAmount(String(getMoneyRewardAmount(undefined, true)));
    }
  };
  const handleMoneyRewardToggle = () => {
    if (type === 'neutral') return;
    const nextEnabled = !moneyReward;
    setMoneyReward(nextEnabled);
    if (nextEnabled && moneyRewardDurationBased && !moneyRewardAmountTouched) {
      setMoneyRewardAmount(String(getMoneyRewardAmount(undefined, true)));
    }
  };
  const selectedCategory = useMemo(() => categories.find(c => c.id === categoryId), [categories, categoryId]);
  const metadataFields = selectedCategory?.metadataFields ?? [];
  const selectedAmountField = getSelectedAmountMetadataField(
    metadataFields,
    metadataAmountFieldKey,
    behavior?.metadataQuantityUnit,
  );
  const amountFieldKeyToSave =
    metadataAmountFieldKey === NO_AMOUNT_FIELD_KEY ? NO_AMOUNT_FIELD_KEY : selectedAmountField?.key;
  const rateBasis = resolveMetadataRateBasis(parseDecimalInput(rateBasisInput));
  // 100 is the default, so it isn't stored; existing behaviours keep working unchanged.
  const rateBasisToSave = rateBasis === DEFAULT_METADATA_RATE_BASIS ? undefined : rateBasis;

  const {
    enabled: starsEnabled,
    period: starPeriod,
    inputs: starInputs,
    validationError: starValidationError,
    parsedStars,
    starThresholdsChanged,
    starPeriodChanged,
    handleToggle: handleStarsToggle,
    handleInputChange: handleStarInputChange,
    handlePeriodChange: handleStarPeriodChange,
    setValidationError: setStarValidationError,
  } = useStarThresholdsForm(behavior, isEdit);

  const {
    inputs: starMoneyMultiplierInputs,
    validationError: starMoneyMultiplierValidationError,
    parsedMultipliers,
    changed: starMoneyMultiplierFormChanged,
    handleInputChange: handleStarMoneyMultiplierInputChange,
    setValidationError: setStarMoneyMultiplierValidationError,
  } = useStarMoneyMultipliersForm(behavior, isEdit);

  const {
    enabled: xpDecayEnabled,
    every: xpDecayEvery,
    unit: xpDecayUnit,
    periodLength: xpDecayPeriodLength,
    byDuration: xpDecayByDuration,
    thenEvery: xpDecayThenEvery,
    thenUnit: xpDecayThenUnit,
    handleChangeThenEvery: handleXpDecayChangeThenEvery,
    handleThenUnitChange: handleXpDecayThenUnitChange,
    handleToggleByDuration: handleXpDecayToggleByDuration,
    handleTrackDurationChange: handleXpDecayTrackDurationChange,
    handleChangePeriodLength: handleXpDecayChangePeriodLength,
    xpDecayChanged,
    handleToggle: handleXpDecayToggle,
    handleChangeEvery: handleXpDecayChangeEvery,
    handleUnitChange: handleXpDecayUnitChange,
    serialized: xpDecaySerialized,
  } = useXPDecayForm(behavior, isEdit);

  // Sleep with an hours target earns by the day's total hours, so the flat XP fields say so (REC-30).
  const xpByHoursTarget =
    xpEnabled &&
    xpDecayEnabled &&
    earnsByHoursTarget(
      behavior && { ...behavior, xpEnabled: true, flatLogXp: flatLogXpToSave, xpDecay: xpDecaySerialized },
    );

  const automation = useBehaviorAutomationForm(behavior, behaviorFormKey);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', () => setIsKeyboardOpen(true));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setIsKeyboardOpen(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (!behavior) return;
    if (skipInitialHydration.current) {
      skipInitialHydration.current = false;
      return;
    }
    setName(behavior.name);
    setType(behavior.type || 'neutral');
    setIcon(iconFromStore(behavior.icon));
    setCategoryId(behavior.categoryId);
    setIsPrivate(behavior.private ?? false);
    setGroup(behavior.group ?? '');
    setSubs(behavior.subBehaviors ?? []);
    setXpEnabled(behavior.xpEnabled === true);
    setDurationXpEnabled(behavior.durationXpEnabled === true);
    setHideTotalXp(behavior.hideTotalXp === true);
    setWakeBonus(behavior.wakeBonusOff !== true);
    setFlatXpEnabled(behavior.flatLogXp != null);
    setFlatXpText(String(behavior.flatLogXp ?? LEGACY_LOG_XP));
    setMoneyReward(behavior.type !== 'neutral' && behavior.moneyReward != null);
    setMoneyRewardAmount(String(getMoneyRewardAmount(behavior.moneyReward, behavior.durationXpEnabled === true)));
    setMoneyRewardAmountTouched(behavior.moneyReward != null);
    setCooldownMinutes(behavior.cooldownMinutes || 0);
    setCooldownType(behavior.cooldownType || 'rest');
    setCooldownUnit(behavior.cooldownUnit);
    setCooldownEnabled(behavior.cooldownEnabled ?? !!behavior.cooldownMinutes);
    setCooldownNotify(behavior.cooldownNotify);
    setTimerLevelBar(behavior.timerLevelBarOff !== true);
    setRankUpNotify(behavior.rankUpNotifyOff !== true);
    setRestTimer(behavior.restTimer);
    setMuscles(behavior.muscles);
    setBehaviorDefaultMetadata(
      Object.fromEntries(Object.entries(behavior.defaultMetadata ?? {}).map(([k, v]) => [k, String(v)])),
    );
    setMetadataAmountFieldKey(behavior.metadataAmountFieldKey);
    setRateBasisInput(String(getMetadataRateBasis(behavior)));
    setAutoTrackEnabled(behavior.autoTrackApp != null);
    setAutoTrackPick(behavior.autoTrackApp);
    setSiteTrackEnabled(behavior.autoTrackSite != null);
    setSiteDomain(behavior.autoTrackSite?.domain ?? '');
    // Re-run only when a saved setting changes: new logs must not wipe what is being edited (e.g. the type).
  }, [behaviorFormKey]);

  useEffect(() => {
    if (!selectedCategoryId || appliedSelectedCategoryIdRef.current === selectedCategoryId) return;
    if (!categories.some(c => c.id === selectedCategoryId)) return;
    appliedSelectedCategoryIdRef.current = selectedCategoryId;
    setCategoryId(selectedCategoryId);
    navigation.setParams({ selectedCategoryId: undefined });
  }, [categories, navigation, selectedCategoryId]);

  useEffect(() => {
    if (!categoryId || categories.some(c => c.id === categoryId)) return;
    setCategoryId(undefined);
  }, [categories, categoryId]);

  useEffect(() => {
    const amountFields = getAmountMetadataFields(metadataFields);
    if (amountFields.length === 0) {
      if (metadataAmountFieldKey !== undefined) setMetadataAmountFieldKey(undefined);
      return;
    }
    if (metadataAmountFieldKey === NO_AMOUNT_FIELD_KEY) return;
    if (!amountFields.some(field => field.key === metadataAmountFieldKey)) {
      setMetadataAmountFieldKey(selectedAmountField?.key);
    }
  }, [metadataAmountFieldKey, metadataFields, selectedAmountField?.key]);

  let defaultMetadataChanged = false;
  if (isEdit && behavior) {
    const orig = behavior.defaultMetadata ?? {};
    const keys = new Set([...Object.keys(orig), ...Object.keys(behaviorDefaultMetadata)]);
    defaultMetadataChanged = [...keys].some(k => String(orig[k] ?? '') !== (behaviorDefaultMetadata[k] ?? ''));
  }

  const savedMoneyRewardAmount = getMoneyRewardAmount(behavior?.moneyReward, behavior?.durationXpEnabled === true);
  const moneyRewardEnabled = type !== 'neutral' && moneyReward;
  const starMoneyMultipliersEnabled = starsEnabled && moneyRewardEnabled;
  const starMoneyMultipliersChanged = starMoneyMultipliersEnabled
    ? starMoneyMultiplierFormChanged
    : behavior?.starMoneyMultipliers != null;
  const starMoneyMultipliersInvalid = starMoneyMultipliersEnabled && parsedMultipliers.values == null;
  const savedMoneyRewardEnabled = behavior?.type !== 'neutral' && behavior?.moneyReward != null;
  const moneyRewardInputInvalid = moneyRewardEnabled && moneyRewardAmount.trim() === '';
  const moneyRewardAmountChanged =
    moneyRewardEnabled && (moneyRewardInputInvalid || parseVndInput(moneyRewardAmount) !== savedMoneyRewardAmount);

  const hasChanges =
    isEdit &&
    behavior &&
    (name.trim() !== behavior.name ||
      type !== behavior.type ||
      icon.trim() !== iconFromStore(behavior.icon) ||
      categoryId !== behavior.categoryId ||
      isPrivate !== (behavior.private ?? false) ||
      normalizeGroupName(group) !== normalizeGroupName(behavior.group) ||
      groupEmoji !== savedGroupEmoji ||
      JSON.stringify(subs) !== JSON.stringify(behavior.subBehaviors ?? []) ||
      xpEnabled !== (behavior.xpEnabled === true) ||
      durationXpEnabled !== (behavior.durationXpEnabled === true) ||
      hideTotalXp !== (behavior.hideTotalXp === true) ||
      wakeBonus !== (behavior.wakeBonusOff !== true) ||
      flatLogXpToSave !== behavior.flatLogXp ||
      moneyRewardEnabled !== savedMoneyRewardEnabled ||
      moneyRewardAmountChanged ||
      starMoneyMultipliersChanged ||
      cooldownEnabled !== (behavior.cooldownEnabled ?? !!behavior.cooldownMinutes) ||
      cooldownMinutes !== (behavior.cooldownMinutes || 0) ||
      cooldownType !== (behavior.cooldownType || 'rest') ||
      cooldownUnit !== behavior.cooldownUnit ||
      cooldownNotify !== behavior.cooldownNotify ||
      timerLevelBar !== (behavior.timerLevelBarOff !== true) ||
      rankUpNotify !== (behavior.rankUpNotifyOff !== true) ||
      JSON.stringify(restTimer) !== JSON.stringify(behavior.restTimer) ||
      JSON.stringify(muscles) !== JSON.stringify(behavior.muscles) ||
      defaultMetadataChanged ||
      rateBasis !== getMetadataRateBasis(behavior) ||
      amountFieldKeyToSave !==
        (behavior.metadataAmountFieldKey === NO_AMOUNT_FIELD_KEY
          ? NO_AMOUNT_FIELD_KEY
          : getSelectedAmountMetadataField(metadataFields, behavior.metadataAmountFieldKey)?.key) ||
      starThresholdsChanged ||
      starPeriodChanged ||
      xpDecayChanged ||
      automation.changed ||
      (autoTrackEnabled && autoTrackPick ? autoTrackPick.packageName : undefined) !==
        behavior.autoTrackApp?.packageName ||
      (normalizedSiteDomain || undefined) !== behavior.autoTrackSite?.domain ||
      alternativeIds.join() !== (savedAlternativeIds ?? []).join());

  // A new behavior can open with a name or icon filled in (a search, a tracked site): that alone is nothing to lose.
  const isDirty = isEdit
    ? !!hasChanges
    : (name.trim().length > 0 || icon.trim().length > 0) && (name !== opened.name || icon !== opened.icon);
  const leave = useDiscardGuard(isDirty);

  const handleSave = () => {
    const { addBehavior, updateBehavior } = useBehaviorStore.getState();
    const trimmed = name.trim();
    if (!trimmed) return;
    if (parsedStars.error) {
      setStarValidationError(parsedStars.error);
      return;
    }
    setStarValidationError(null);
    if (moneyRewardInputInvalid || siteDomainInvalid) return;
    // Both only show while Track XP is on; an empty box would otherwise save as a number nobody typed.
    if (xpEnabled && xpDecayEnabled && xpDecayEvery <= 0) return;
    if (xpEnabled && (durationXpEnabled || flatXpEnabled) && flatXpInvalid) return;
    if (starMoneyMultipliersInvalid) {
      setStarMoneyMultiplierValidationError(parsedMultipliers.error);
      return;
    }
    const moneyRewardConfig = moneyRewardEnabled ? parseVndInput(moneyRewardAmount) : undefined;
    const starMoneyMultipliersConfig = starMoneyMultipliersEnabled
      ? (parsedMultipliers.values ?? undefined)
      : undefined;
    const defaultMetadataObj = Object.fromEntries(
      Object.entries(behaviorDefaultMetadata)
        .map(([k, v]) => [k, parseDecimalInput(v)] as const)
        .filter((entry): entry is readonly [string, number] => entry[1] != null && entry[1] !== 0),
    );
    const autoTrackApp = getAutoTrackApp(
      autoTrackEnabled ? autoTrackPick : undefined,
      behavior?.autoTrackApp,
      useSettingsStore.getState().dayCutoffHour,
      Date.now(),
      behavior?.autoTrackStopped,
    );
    const autoTrackSite = getAutoTrackSite(
      normalizedSiteDomain || undefined,
      behavior?.autoTrackSite,
      useSettingsStore.getState().dayCutoffHour,
      Date.now(),
      behavior?.autoTrackStopped,
    );
    const notifySettings = {
      cooldownNotify,
      timerLevelBarOff: timerLevelBar ? undefined : (true as const),
      rankUpNotifyOff: rankUpNotify ? undefined : (true as const),
    };
    if (isEdit && behavior) {
      updateBehavior(behavior.id, {
        name: trimmed,
        type,
        icon: iconForStore(icon),
        cooldownMinutes,
        cooldownType,
        categoryId: categoryId || undefined,
        cooldownUnit: cooldownUnit || undefined,
        cooldownEnabled,
        private: isPrivate,
        defaultMetadata: defaultMetadataObj,
        metadataAmountFieldKey: amountFieldKeyToSave,
        metadataRateBasis: rateBasisToSave,
        starThresholds: starsEnabled ? (parsedStars.values ?? undefined) : undefined,
        starPeriod: starsEnabled ? starPeriod : undefined,
        starMoneyMultipliers: starMoneyMultipliersConfig,
        // XP is opt-in. When off, preserve the existing xpDecay config (it's ignored at runtime).
        xpEnabled: xpEnabled ? true : undefined,
        xpDecay: xpEnabled ? (xpDecayEnabled ? xpDecaySerialized : undefined) : behavior?.xpDecay,
        durationXpEnabled: durationXpEnabled ? true : undefined,
        hideTotalXp: xpEnabled && hideTotalXp ? true : undefined,
        wakeBonusOff: wakeBonus ? undefined : true,
        ...notifySettings,
        flatLogXp: flatLogXpToSave,
        moneyReward: moneyRewardConfig,
        autoTrackApp,
        autoTrackSite,
        autoTrackStopped: getAutoTrackStopped(behavior.autoTrackStopped, behavior, { autoTrackApp, autoTrackSite }),
        group: normalizeGroupName(group),
        restTimer,
        muscles,
        ...automation.values,
      });
      useCravingsStore.getState().setAlternatives(behavior.id, alternativeIds);
      useBehaviorStore.getState().setSubBehaviors(
        behavior.id,
        subs.map(sub => ({ ...sub, name: sub.name.trim() })).filter(sub => sub.name),
      );
    } else {
      addBehavior(
        trimmed,
        type,
        iconForStore(icon),
        cooldownMinutes,
        cooldownType,
        categoryId || undefined,
        cooldownUnit || undefined,
        isPrivate,
        defaultMetadataObj,
        selectedAmountField?.key,
        starsEnabled ? (parsedStars.values ?? undefined) : undefined,
        starsEnabled ? starPeriod : undefined,
        starMoneyMultipliersConfig,
        xpEnabled ? true : undefined,
        xpDecayEnabled ? xpDecaySerialized : undefined,
        cooldownEnabled,
        durationXpEnabled ? true : undefined,
        xpEnabled && hideTotalXp ? true : undefined,
        moneyRewardConfig,
        autoTrackApp,
        autoTrackSite,
        normalizeGroupName(group),
        rateBasisToSave,
        flatLogXpToSave,
        restTimer,
        wakeBonus ? undefined : true,
      );
      // New behaviours append, so the last one is the one just added.
      const added = useBehaviorStore.getState().behaviors.at(-1);
      const extras = { ...(muscles !== undefined ? { muscles } : {}), ...automation.values, ...notifySettings };
      if (added && Object.values(extras).some(value => value !== undefined)) {
        useBehaviorStore.getState().updateBehavior(added.id, extras);
      }
    }
    const groupName = normalizeGroupName(group);
    if (groupName && groupEmoji.trim() !== savedGroupEmoji) {
      useBehaviorStore.getState().setGroupEmoji(groupName, groupEmoji.trim() || undefined);
    }
    if (autoTrackApp || autoTrackSite) syncAppUsage();
    if (automation.values.autoLogPlaces && automation.changed && !IS_WEB) {
      requestPlaceTaskPermissions('Auto-log needs to know when you arrive or leave while Recupero is closed.')
        .then(() => resyncReminders())
        .catch(error => console.warn('Auto-log place setup failed', error));
    }
    leave();
    navigation.goBack();
  };

  const detailsBlock = (
    <>
      <View style={styles.row}>
        <EmojiPicker
          value={icon}
          onChangeText={setIcon}
          nameHint={name}
          onPick={() => nameRef.current?.focus()}
          onOpenChange={setEmojiKeyboardOpen}
        />
        <NameInput
          ref={nameRef}
          value={name}
          onChangeText={setName}
          onSubmit={handleSave}
        />
      </View>

      <SimilarBehaviorsList
        name={name}
        excludeId={behaviorId}
      />

      <BehaviorTypePicker
        value={type}
        onChange={setType}
      />

      <CategoryPicker
        categories={categories}
        selectedId={categoryId}
        onChange={handleCategoryChange}
        forceShowNames
        selectCreatedCategoryOnSave
      />

      <BehaviorGroupField
        value={group}
        onChange={setGroup}
        emoji={groupEmoji}
        onEmojiChange={setGroupEmojiDraft}
      />

      {isEdit && (
        <SubBehaviorsField
          value={subs}
          onChange={setSubs}
        />
      )}

      {/* Only undesirable behaviours get ridden out. Hiding it keeps the saved list untouched. */}
      {isEdit && behavior && type === 'undesirable' && (
        <CravingAlternativesField
          behaviorId={behavior.id}
          value={alternativeIds}
          onChange={setAlternativeIds}
        />
      )}

      <BehaviorMetadataEditor
        categoryId={categoryId}
        categories={categories}
        defaults={behaviorDefaultMetadata}
        amountFieldKey={amountFieldKeyToSave}
        rateBasis={rateBasisInput}
        onRateBasisChange={setRateBasisInput}
        onChange={setBehaviorDefaultMetadata}
        onAmountFieldChange={setMetadataAmountFieldKey}
        onIconPick={setIcon}
        currentIcon={icon}
        nameHint={name}
      />
    </>
  );
  const trackingBlock = (
    <>
      <CheckboxRow
        label="Cooldown"
        hint="Limit how often this can be logged"
        checked={cooldownEnabled}
        onToggle={handleCooldownToggle}
      >
        {cooldownEnabled && (
          <View style={styles.cooldownSection}>
            <View style={styles.cooldownLabelRow}>
              <CooldownIcon size={14} />
              <Text style={styles.cooldownLabel}>Type</Text>
              <CooldownTypeToggle
                value={cooldownType}
                onChange={setCooldownType}
                style={styles.cooldownTypeRow}
              />
            </View>
            <CooldownInput
              cooldownMinutes={cooldownMinutes}
              onChange={setCooldownMinutes}
              preferredUnit={cooldownUnit}
              onUnitChange={setCooldownUnit}
            />
            <CheckboxRow
              label="Notify when it ends"
              hint={cooldownType === 'limit' ? 'Tells you the limit is over' : 'Tells you when you can do it again'}
              checked={cooldownNotifyOn}
              onToggle={() => toggleWithPermission(!cooldownNotifyOn, setCooldownNotify)}
              variant="row"
            />
          </View>
        )}
      </CheckboxRow>

      <BehaviorRestTimerField
        categoryId={categoryId || undefined}
        value={restTimer}
        onChange={setRestTimer}
      />

      <BehaviorMusclesField
        categoryId={categoryId || undefined}
        value={muscles}
        onChange={setMuscles}
      />

      <StarThresholdsFormField
        enabled={starsEnabled}
        period={starPeriod}
        inputs={starInputs}
        validationError={starValidationError}
        onToggle={handleStarsToggle}
        onInputChange={handleStarInputChange}
        onPeriodChange={handleStarPeriodChange}
      />

      <QueueNextField
        behaviorId={behavior?.id}
        enabled={automation.queueEnabled}
        value={automation.queueNext}
        onToggle={automation.toggleQueue}
        onChange={automation.setQueueNext}
      />

      <AutoTrackAppField
        enabled={autoTrackEnabled}
        app={autoTrackPick}
        onToggle={() => setAutoTrackEnabled(v => !v)}
        onAppChange={handleAutoTrackAppChange}
      />

      <AutoTrackSiteField
        enabled={siteTrackEnabled}
        domain={siteDomain}
        onToggle={handleSiteTrackToggle}
        onDomainChange={setSiteDomain}
      />

      <AutoLogPlacesField
        enabled={automation.placesEnabled}
        value={automation.autoLogPlaces}
        onToggle={() => {
          // Visits are logged with a start and an end.
          if (!automation.placesEnabled) setDurationXpEnabled(true);
          automation.togglePlaces();
        }}
        onChange={automation.setAutoLogPlaces}
      />

      <CheckboxRow
        label="Track duration"
        hint={xpEnabled ? 'Use start and end time, awarding 1 XP per minute' : 'Use start and end time for each log'}
        checked={durationXpEnabled}
        onToggle={handleDurationXpToggle}
      >
        {xpEnabled && (durationXpEnabled || flatXpEnabled) && (
          <View style={styles.xpOptions}>
            <CheckboxRow
              label="Don't count duration for XP"
              hint={
                xpByHoursTarget
                  ? `Under ${xpDecaySerialized?.every}h earns nothing; more hours earn more`
                  : durationXpEnabled
                    ? 'Duration is still tracked; each log earns flat XP'
                    : 'Each log earns flat XP, older timed logs too'
              }
              checked={flatXpEnabled}
              onToggle={() => setFlatXpEnabled(v => !v)}
              variant="row"
            />
            {flatXpEnabled && (
              <View style={styles.flatXpRow}>
                <Text
                  style={styles.flatXpLabel}
                  numberOfLines={1}
                >
                  {xpByHoursTarget ? `XP per ${xpDecaySerialized?.every}h` : 'XP per log'}
                </Text>
                <TextInput
                  style={styles.flatXpInput}
                  keyboardType="decimal-pad"
                  value={flatXpText}
                  onChangeText={setFlatXpText}
                  placeholder={String(LEGACY_LOG_XP)}
                  placeholderTextColor={Colors.text.faint}
                  selectTextOnFocus
                />
              </View>
            )}
            {flatXpInvalid && <Text style={styles.inputError}>Enter the XP per log</Text>}
          </View>
        )}
      </CheckboxRow>

      <CheckboxRow
        label="Track XP"
        hint="Show level, XP bar, and decay"
        checked={xpEnabled}
        onToggle={() => setXpEnabled(v => !v)}
      >
        {xpEnabled && (
          <View style={styles.xpOptions}>
            <XPDecayInput
              enabled={xpDecayEnabled}
              every={xpDecayEvery}
              unit={xpDecayUnit}
              periodLength={xpDecayPeriodLength}
              byDuration={xpDecayByDuration}
              trackDuration={durationXpEnabled}
              thenEvery={xpDecayThenEvery}
              thenUnit={xpDecayThenUnit}
              onChangeThenEvery={handleXpDecayChangeThenEvery}
              onThenUnitChange={handleXpDecayThenUnitChange}
              onToggleByDuration={handleXpDecayToggleByDuration}
              onChangePeriodLength={handleXpDecayChangePeriodLength}
              onToggle={handleXpDecayToggle}
              onChangeEvery={handleXpDecayChangeEvery}
              onUnitChange={handleXpDecayUnitChange}
            />
            <CheckboxRow
              label="Wake-up bonus"
              hint="More XP soon after waking, less late at night"
              checked={wakeBonus}
              onToggle={() => setWakeBonus(v => !v)}
              variant="row"
            />
            <CheckboxRow
              label="Level bar on timer"
              hint="In the timer notification"
              checked={timerLevelBar}
              onToggle={() => setTimerLevelBar(v => !v)}
              variant="row"
            />
            {type !== 'undesirable' && (
              <CheckboxRow
                label="Notify on rank up"
                hint="Only while Recupero is closed"
                checked={rankUpNotify}
                onToggle={() => toggleWithPermission(!rankUpNotify, setRankUpNotify)}
                variant="row"
              />
            )}
            <CheckboxRow
              label="Hide Total XP"
              hint="Hide lifetime XP in habit details"
              checked={hideTotalXp}
              onToggle={() => setHideTotalXp(v => !v)}
              variant="row"
            />
          </View>
        )}
      </CheckboxRow>

      {moneyRewardsEnabled && (
        <CheckboxRow
          label={type === 'undesirable' ? 'Money penalty' : 'Reward money'}
          hint={type === 'neutral' ? 'Neutral logs do not change money' : undefined}
          checked={moneyRewardEnabled}
          disabled={type === 'neutral'}
          onToggle={handleMoneyRewardToggle}
        >
          {moneyRewardEnabled && (
            <View style={styles.moneyOptions}>
              <MoneyRewardInput
                value={moneyRewardAmount}
                rateLabel={moneyRewardDurationBased ? 'per minute' : 'per log'}
                negative={type === 'undesirable'}
                onChangeText={value => {
                  setMoneyRewardAmountTouched(true);
                  setMoneyRewardAmount(sanitizeVndInput(value));
                }}
              />
              {starsEnabled && (
                <StarMoneyMultipliersFormField
                  inputs={starMoneyMultiplierInputs}
                  validationError={starMoneyMultiplierValidationError ?? parsedMultipliers.error}
                  onInputChange={handleStarMoneyMultiplierInputChange}
                />
              )}
            </View>
          )}
        </CheckboxRow>
      )}

      <CheckboxRow
        label="Private"
        checked={isPrivate}
        onToggle={() => setIsPrivate(v => !v)}
      />
    </>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={[styles.header, capped]}>
        <BackButton />
        <ScreenTitle>{isEdit ? 'Edit Behavior' : 'New Behavior'}</ScreenTitle>
      </View>
      {/* Save sits in normal flow under the scroll area; the SafeAreaView bottom padding keeps it above the system nav bar. */}
      <View style={styles.flex}>
        <KeyboardAvoidingView
          behavior="padding"
          style={styles.flex}
        >
          <ScrollView
            style={styles.flex}
            onLayout={onLayout}
            contentContainerStyle={[styles.form, capped, emojiKeyboardOpen && styles.formWithEmojiOpen]}
            keyboardShouldPersistTaps="handled"
          >
            {twoPane ? (
              <View style={styles.panes}>
                <View style={styles.pane}>{detailsBlock}</View>
                <View style={[styles.pane, styles.trackingPane]}>
                  <CueSectionLabel>Tracking</CueSectionLabel>
                  {trackingBlock}
                </View>
              </View>
            ) : (
              <>
                {detailsBlock}
                {trackingBlock}
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>

        {!isKeyboardOpen && (
          <View style={[styles.footer, capped, wide && styles.footerWide]}>
            <Button
              variant="primary"
              fab
              style={[styles.saveButton, IS_WEB && styles.saveButtonWeb, wide && styles.saveButtonWide]}
              onPress={handleSave}
              disabled={
                isEdit
                  ? !hasChanges || moneyRewardInputInvalid || starMoneyMultipliersInvalid || siteDomainInvalid
                  : !name.trim() ||
                    !icon.trim() ||
                    moneyRewardInputInvalid ||
                    starMoneyMultipliersInvalid ||
                    siteDomainInvalid
              }
            >
              {isEdit ? 'Save' : 'Add'}
            </Button>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

// #region Sub-components

interface NameInputProps {
  value: string;
  onChangeText: (v: string) => void;
  onSubmit: () => void;
}
const NameInput = React.forwardRef<RNTextInput, NameInputProps>(function NameInput(
  { value, onChangeText, onSubmit },
  ref,
) {
  return (
    <TextInput
      ref={ref}
      style={styles.nameInput}
      placeholder="e.g. Water, Push-ups"
      placeholderTextColor={Colors.text.faint}
      value={value}
      onChangeText={onChangeText}
      onSubmitEditing={onSubmit}
      returnKeyType="done"
    />
  );
});

// #endregion

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg.primary,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingBottom: 8,
  },
  title: {
    color: Colors.text.primary,
    fontSize: 20,
    fontWeight: '700',
    marginLeft: 4,
  },
  form: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
    gap: 20,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
  },
  saveButton: {
    position: 'relative',
    bottom: undefined,
    left: undefined,
    right: undefined,
  },
  // Web only: react-native-web ignores `undefined`, so the FAB's offsets and `flex: 0` (which squashed the button to
  // 28px and clipped "Add") need explicit values. The phone keeps the original style above.
  saveButtonWeb: {
    bottom: 0,
    left: 0,
    right: 0,
    flexBasis: 'auto',
  },
  capped: {
    width: '100%',
    maxWidth: FORM_CONTENT_MAX,
    alignSelf: 'center',
  },
  panes: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 24,
  },
  pane: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    gap: 20,
  },
  trackingPane: {
    // 2 : 3 beside the main pane (flex 1), capped so it stays a side column
    flex: 2 / 3,
    flexBasis: 0,
    maxWidth: 400,
    gap: 10,
  },
  footerWide: {
    alignItems: 'flex-end',
    borderTopWidth: 1,
    borderTopColor: Colors.border.default,
  },
  saveButtonWide: {
    minWidth: 160,
    paddingHorizontal: 36,
  },
  formWithEmojiOpen: {
    paddingBottom: 320,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  nameInput: {
    flex: 1,
    backgroundColor: Colors.bg.input,
    color: Colors.text.primary,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  cooldownSection: {
    gap: 8,
  },
  cooldownLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cooldownLabel: {
    color: Colors.text.muted,
    fontSize: 13,
    fontWeight: '600',
  },
  xpOptions: {
    gap: 10,
    paddingLeft: 16,
  },
  inputError: {
    color: Colors.typeText.undesirable,
    fontSize: 12,
  },
  flatXpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  flatXpLabel: {
    color: Colors.text.muted,
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 0,
  },
  flatXpInput: {
    flex: 1,
    minWidth: 0,
    backgroundColor: Colors.bg.elevated,
    color: Colors.text.primary,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  moneyOptions: {
    gap: 12,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 0,
    alignSelf: 'center',
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border.default,
  },
  cooldownTypeRow: {
    marginLeft: 'auto',
    alignSelf: 'auto',
  },
});
