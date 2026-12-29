import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Keyboard, Platform, ToastAndroid } from 'react-native';
import { v4 as uuidv4 } from 'uuid';
import { type MoneyRewardPreview, REWARD_ANIMATION_MS } from '../../../components/log-reward-preview';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useChecklistsStore } from '../../../store/checklists-store';
import { useCuesStore } from '../../../store/cues-store';
import { usePendingLogsStore } from '../../../store/pending-logs-store';
import { useSettingsStore } from '../../../store/settings-store';
import { useTimerStore } from '../../../store/timer-store';
import { useUpNextStore } from '../../../store/up-next-store';
import type { BehaviorEntry, LogEntry } from '../../../types/behavior';
import type { CueRef } from '../../../types/cue';
import type { RootStackParamList } from '../../../types/navigation';
import { trackEvent } from '../../../utils/analytics';
import { switchMemberMetadataValues } from '../../../utils/behavior-group-utils';
import { placeCueRef } from '../../../utils/cue-utils';
import { timestampForDateTime, toDateString } from '../../../utils/date-utils';
import { findPlaceAtPoint } from '../../../utils/geofence-utils';
import { getCurrentPointIfPermitted } from '../../../utils/location-utils';
import { hasLogDraftChanges, type LogDraft } from '../../../utils/log-draft-utils';
import {
  formatEndDateLabel,
  getDayMaxTimestamp,
  getDefaultTimedLogStartTimestamp,
  getLogFormTimestamp,
  getOvernightEndTimestamp,
  getTimeOfDaySeconds,
  getTimeRangeDurationMs,
} from '../../../utils/log-utils';
import {
  buildCalculatedMetadata,
  buildLogMetadata,
  getBehaviorAmountField,
  getBehaviorMetadataFields,
  getCalculatedMetadataFields,
  getInitialLogMetadataValues,
  getManualMetadataFields,
  getSelectedAmountMetadataField,
  isLinkMetadataField,
  NO_AMOUNT_FIELD_KEY,
  type StackedLog,
} from '../../../utils/metadata-calculation-utils';
import {
  buildBehaviorFormMetadata,
  getBehaviorFormFields,
  getBehaviorInitialTypedFormulaKeys,
  getBehaviorRememberedTypedKeys,
  getFormCalculatedValues,
  getFormProgressByField,
  getStackedTypedFormulaKeys,
  getVisibleMetadataFields,
} from '../../../utils/metadata-form-utils';
import {
  getActiveFormulaFields,
  resolveFormulaState,
  setFormulaFieldTyped,
} from '../../../utils/metadata-formula-utils';
import { getFirstLinkField } from '../../../utils/metadata-link-utils';
import { getMoneyRewardForLog, getStarMoneyMultiplierForLog } from '../../../utils/money-utils';
import { getDefaultSubId, getSubBehaviors } from '../../../utils/sub-behavior-utils';
import { MIGRATION_TASK_FIELD_KEY, withTaskField } from '../../../utils/task-note-migration-utils';
import { formatDuration } from '../../../utils/time-utils';
import { getQueueTargets, getUpNextItemId } from '../../../utils/up-next-utils';
import { getBonusXp, getLogWakeMultiplier } from '../../../utils/wake-bonus-utils';
import { getBaseLogXp, getFlatLogXp, XP_PER_LOG } from '../../../utils/xp-utils';
import { TimePicker } from './time-picker';

export interface BehaviorLogFormProps {
  behaviorId: string;
  behavior: BehaviorEntry;
  editLogId?: string;
  /** Prefill from a log saved for later; logging it removes it. */
  pendingLogId?: string;
  initialNotes?: string;
  /** Task the log is for (e.g. from the Tasks timer): fills the category's Task field. */
  initialTaskId?: string;
  initialCues?: CueRef[];
  /** Opened from a checklist row: the log joins today's checklist run and ticks the item. */
  checklistItem?: { checklistId: string; itemId: string };
  /** Opened from a meal's portion: prefills its amount and marks the new log as that portion. */
  batchPortion?: { portionId: string; amount: number };
  /** Sub preselected by the Timer screen. */
  initialSubId?: string;
  timerStartTimestamp?: number;
  timerEndTimestamp?: number;
  onSaved: () => void;
  /** Told whether leaving now would lose something. */
  onDirtyChange?: (dirty: boolean) => void;
}

export function useBehaviorLogForm({
  behaviorId,
  behavior,
  editLogId,
  pendingLogId,
  initialNotes,
  initialTaskId,
  initialCues,
  checklistItem,
  batchPortion,
  initialSubId,
  timerStartTimestamp,
  timerEndTimestamp,
  onSaved,
  onDirtyChange,
}: BehaviorLogFormProps) {
  const pendingLog = usePendingLogsStore.getState().pendingLogs.find(p => p.id === pendingLogId);
  const existingLog = useMemo(
    () => (editLogId ? behavior.logs.find(log => log.id === editLogId) : undefined),
    [behavior.logs, editLogId],
  );
  const hasTimerRange = timerStartTimestamp != null && timerEndTimestamp != null;
  const category = useBehaviorStore(
    useCallback(
      state => (behavior.categoryId ? state.categories.find(c => c.id === behavior.categoryId) : undefined),
      [behavior.categoryId],
    ),
  );
  const allBehaviors = useBehaviorStore(state => state.behaviors);
  const categoryBehaviors = useMemo(
    () => (behavior.categoryId ? allBehaviors.filter(b => b.categoryId === behavior.categoryId) : undefined),
    [allBehaviors, behavior.categoryId],
  );
  const logBehavior = useBehaviorStore(state => state.logBehavior);
  const updateLog = useBehaviorStore(state => state.updateLog);
  const removeLog = useBehaviorStore(state => state.removeLog);
  const dayCutoffHour = useSettingsStore(s => s.dayCutoffHour);
  const moneyRewardsEnabled = useSettingsStore(s => s.moneyRewardsEnabled);

  const nowRef = useRef(new Date());
  const todayStr = toDateString(nowRef.current, dayCutoffHour);

  const initialDate = existingLog
    ? toDateString(new Date(existingLog.timestamp), dayCutoffHour)
    : timerStartTimestamp != null
      ? toDateString(new Date(timerStartTimestamp), dayCutoffHour)
      : todayStr;
  const initialEndTimestamp = useMemo(() => {
    if (existingLog?.endTimestamp != null) return existingLog.endTimestamp;
    if (existingLog) return existingLog.timestamp;
    if (timerEndTimestamp != null) return timerEndTimestamp;
    return nowRef.current.getTime();
  }, [existingLog, timerEndTimestamp]);
  const initialStartTimestamp =
    existingLog?.timestamp ??
    timerStartTimestamp ??
    getDefaultTimedLogStartTimestamp(new Date(initialEndTimestamp), dayCutoffHour);
  const showTimeRange =
    hasTimerRange || existingLog?.endTimestamp != null || (!existingLog && behavior.durationXpEnabled === true);
  const showSeconds = false;
  const initialStartSeconds = showSeconds
    ? getTimeOfDaySeconds(initialStartTimestamp)
    : Math.floor(getTimeOfDaySeconds(initialStartTimestamp) / 60) * 60;
  const initialEndSeconds = showSeconds
    ? getTimeOfDaySeconds(initialEndTimestamp)
    : Math.floor(getTimeOfDaySeconds(initialEndTimestamp) / 60) * 60;

  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [startSeconds, setStartSeconds] = useState(initialStartSeconds);
  const [endSeconds, setEndSeconds] = useState(initialEndSeconds);
  const notesRef = useRef<import('react-native').TextInput>(null);
  const taskField = getFirstLinkField(category?.metadataFields, 'task');
  // With a Task field the task is linked there, so its name does not also go into the notes.
  const linkedInitialTaskId = initialTaskId;
  const [notes, setNotes] = useState(
    String(existingLog?.metadata?.notes ?? pendingLog?.notes ?? (linkedInitialTaskId ? '' : (initialNotes ?? ''))),
  );
  const [selectedCues, setSelectedCues] = useState<CueRef[]>(() =>
    existingLog ? (existingLog.cues ?? []) : (pendingLog?.cues ?? initialCues ?? []),
  );
  /** Set once the user taps a place cue, so the automatic place pick never overrides their choice. */
  const placeCueTouchedRef = useRef(false);
  const toggleCue = useCallback((ref: CueRef) => {
    if (ref.startsWith('place:')) placeCueTouchedRef.current = true;
    setSelectedCues(current => (current.includes(ref) ? current.filter(item => item !== ref) : [...current, ref]));
  }, []);
  const places = useCuesStore(state => state.places);
  // New logs: pre-select the saved place the phone is currently inside (only if location is already allowed).
  // biome-ignore lint/correctness/useExhaustiveDependencies: only check the location once, when the form opens
  useEffect(() => {
    if (existingLog || places.length === 0) return;
    let cancelled = false;
    getCurrentPointIfPermitted()
      .then(point => {
        const place = point ? findPlaceAtPoint(places, point) : undefined;
        if (cancelled || !place || placeCueTouchedRef.current) return;
        const ref = placeCueRef(place.id);
        const add = (current: readonly CueRef[]) => (current.includes(ref) ? [...current] : [...current, ref]);
        setSelectedCues(add);
        setOpened(current => ({ ...current, cues: add(current.cues) }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  const [timePickerCollapsed, setTimePickerCollapsed] = useState(true);
  /** Sub-behavior the log is for ("For" row). Untagged edited logs stay untagged until one is picked. */
  const subs = getSubBehaviors(behavior);
  const [subId, setSubId] = useState<string | undefined>(() =>
    existingLog
      ? existingLog.subId
      : initialSubId && subs.some(sub => sub.id === initialSubId)
        ? initialSubId
        : getDefaultSubId(behavior),
  );

  /** Editing a log without a Task field (or category) still offers one; with a category, saving a task adds the field to it. */
  const categoryFields = useMemo(
    () => (editLogId ? withTaskField(category?.metadataFields) : (category?.metadataFields ?? [])),
    [category, editLogId],
  );
  /** Fields (with "Unit from Base" resolved for this behaviour), the Base amount field and the "None" amount opt-out. */
  const {
    fields: metadataFields,
    amountField,
    amountOptedOut,
  } = useMemo(() => getBehaviorFormFields(behavior, categoryFields), [behavior, categoryFields]);
  const manualMetadataFields = useMemo(() => getManualMetadataFields(metadataFields), [metadataFields]);
  const visibleMetadataFields = useMemo(
    () => getVisibleMetadataFields(metadataFields, amountOptedOut),
    [amountOptedOut, metadataFields],
  );
  const calculatedMetadataFields = useMemo(
    () => (amountOptedOut ? [] : getCalculatedMetadataFields(metadataFields)),
    [amountOptedOut, metadataFields],
  );
  /** Formula fields in Manual mode. An edited log opens the way it was saved; a new one the way this behaviour
   *  was last logged (Manual when it was never chosen). */
  const [typedFormulaKeys, setTypedFormulaKeys] = useState<string[]>(() =>
    getBehaviorInitialTypedFormulaKeys(behavior, categoryFields, existingLog?.metadata, pendingLog?.metadataValues),
  );
  const [metadataValues, setMetadataValues] = useState<Record<string, string>>(() => {
    const values: Record<string, string> = {};
    if (existingLog?.metadata) {
      for (const field of metadataFields) {
        const value = existingLog.metadata[field.key];
        if (value != null) values[field.key] = String(value);
      }
    } else if (pendingLog) {
      Object.assign(values, pendingLog.metadataValues);
    } else {
      Object.assign(values, getInitialLogMetadataValues(metadataFields, amountField, behavior.defaultMetadata));
      if (taskField && linkedInitialTaskId) values[taskField.key] = linkedInitialTaskId;
      if (batchPortion && amountField) values[amountField.key] = String(batchPortion.amount);
    }
    return values;
  });
  const categories = useBehaviorStore(state => state.categories);
  /** Switching to another group member (flavour chip) on a new log: swap in its metadata defaults,
   *  keeping values the user typed. Date, time, notes and cues stay as they are. */
  const previousBehaviorRef = useRef(behavior);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only react to switching behaviour
  useEffect(() => {
    const previous = previousBehaviorRef.current;
    previousBehaviorRef.current = behavior;
    if (previous.id === behavior.id || existingLog) return;
    setMetadataValues(current => switchMemberMetadataValues(current, previous, behavior, categories));
    setStackedLogs(current => current.filter(item => item.behaviorId !== behavior.id));
    setOpened(current => ({
      ...current,
      metadataValues: switchMemberMetadataValues(current.metadataValues, previous, behavior, categories),
      stackedLogs: current.stackedLogs.filter(item => item.behaviorId !== behavior.id),
    }));
  }, [behavior.id]);
  /** Other behaviours logged together with this one (habit stacking). New logs only. */
  const [stackedLogs, setStackedLogs] = useState<StackedLog[]>(() => pendingLog?.stacked ?? []);
  const addStackedBehavior = useCallback(
    (stackedBehaviorId: string) => {
      const stackedBehavior = allBehaviors.find(b => b.id === stackedBehaviorId);
      if (!stackedBehavior) return;
      setStackedLogs(current => {
        if (stackedBehaviorId === behaviorId || current.some(item => item.behaviorId === stackedBehaviorId)) {
          return current;
        }
        const fields = getBehaviorMetadataFields(stackedBehavior, categories);
        const values = getInitialLogMetadataValues(
          fields,
          getBehaviorAmountField(stackedBehavior, fields),
          stackedBehavior.defaultMetadata,
        );
        return [
          ...current,
          {
            behaviorId: stackedBehaviorId,
            metadataValues: values,
            typedFormulaKeys: getBehaviorInitialTypedFormulaKeys(stackedBehavior, fields),
          },
        ];
      });
    },
    [allBehaviors, behaviorId, categories],
  );
  const removeStackedBehavior = useCallback((stackedBehaviorId: string) => {
    setStackedLogs(current => current.filter(item => item.behaviorId !== stackedBehaviorId));
  }, []);
  const setStackedMetadataValues = useCallback(
    (stackedBehaviorId: string, update: React.SetStateAction<Record<string, string>>) => {
      setStackedLogs(current =>
        current.map(item =>
          item.behaviorId === stackedBehaviorId
            ? {
                ...item,
                metadataValues: typeof update === 'function' ? update(item.metadataValues) : update,
              }
            : item,
        ),
      );
    },
    [],
  );
  /** Manual/Formula switch on a stacked behaviour's formula field (same rule as the main behaviour's). */
  const setStackedFormulaTyped = useCallback(
    (stackedBehaviorId: string, key: string, typed: boolean) => {
      const stackedBehavior = allBehaviors.find(b => b.id === stackedBehaviorId);
      if (!stackedBehavior) return;
      const stackedCategoryFields = getBehaviorMetadataFields(stackedBehavior, categories);
      const {
        fields,
        amountField: stackedAmountField,
        amountOptedOut: stackedOptedOut,
      } = getBehaviorFormFields(stackedBehavior, stackedCategoryFields);
      const stackedFormulaFields = getActiveFormulaFields(fields, stackedAmountField, stackedOptedOut);
      setStackedLogs(current =>
        current.map(item => {
          if (item.behaviorId !== stackedBehaviorId) return item;
          const next = setFormulaFieldTyped(
            {
              typedKeys: getStackedTypedFormulaKeys(item, stackedBehavior, stackedCategoryFields),
              values: item.metadataValues,
            },
            stackedFormulaFields,
            key,
            typed,
          );
          return { ...item, typedFormulaKeys: next.typedKeys, metadataValues: next.values };
        }),
      );
    },
    [allBehaviors, categories],
  );
  /** Behaviours this log would queue in Up next (new logs of today only), and the ones left out this time. */
  const queueTargets = useMemo(
    () =>
      existingLog || selectedDate !== todayStr
        ? []
        : getQueueTargets(behavior, allBehaviors, nowRef.current.getTime(), dayCutoffHour).filter(
            target => !stackedLogs.some(stacked => stacked.behaviorId === target.behavior.id),
          ),
    [allBehaviors, behavior, dayCutoffHour, existingLog, selectedDate, stackedLogs, todayStr],
  );
  const [queueLeftOutIds, setQueueLeftOutIds] = useState<string[]>([]);
  const toggleQueueTarget = useCallback((id: string) => {
    setQueueLeftOutIds(current => (current.includes(id) ? current.filter(item => item !== id) : [...current, id]));
  }, []);
  const logDraft: LogDraft = {
    date: selectedDate,
    startSeconds,
    endSeconds,
    notes,
    metadataValues,
    typedFormulaKeys,
    cues: selectedCues,
    subId,
    stackedLogs,
    queueLeftOutIds,
  };
  /** What the form filled in by itself: the values it opened with, plus the place and flavour it switched to since. */
  const [opened, setOpened] = useState(logDraft);
  /** Logged already, while the reward animation still plays. */
  const [saved, setSaved] = useState(false);
  /** What gets saved: the typed values with formula results filled in. */
  const { formulaFields, effectiveValues: effectiveMetadataValues } = useMemo(
    () =>
      resolveFormulaState({
        fields: metadataFields,
        amountField,
        amountOptedOut,
        values: metadataValues,
        typedKeys: typedFormulaKeys,
      }),
    [amountField, amountOptedOut, metadataFields, metadataValues, typedFormulaKeys],
  );
  const setFormulaTyped = useCallback(
    (key: string, typed: boolean) => {
      const next = setFormulaFieldTyped(
        { typedKeys: typedFormulaKeys, values: metadataValues },
        formulaFields,
        key,
        typed,
      );
      setTypedFormulaKeys(next.typedKeys);
      setMetadataValues(next.values);
    },
    [formulaFields, metadataValues, typedFormulaKeys],
  );
  const calculatedMetadataValues = useMemo(
    () =>
      getFormCalculatedValues({
        fields: metadataFields,
        amountField,
        values: effectiveMetadataValues,
        defaultMetadata: behavior.defaultMetadata,
        rateBasis: behavior.metadataRateBasis,
      }),
    [amountField, behavior.defaultMetadata, behavior.metadataRateBasis, effectiveMetadataValues, metadataFields],
  );

  const progressByField = useMemo(
    () =>
      getFormProgressByField({
        behavior,
        fields: metadataFields,
        values: effectiveMetadataValues,
        calculatedValues: calculatedMetadataValues,
        dateStr: selectedDate,
        dayCutoffHour,
        editLogId,
        categoryBehaviors,
      }),
    [
      behavior,
      calculatedMetadataValues,
      categoryBehaviors,
      dayCutoffHour,
      editLogId,
      effectiveMetadataValues,
      metadataFields,
      selectedDate,
    ],
  );

  const maxTimestampForDate = useMemo(
    () => getDayMaxTimestamp(selectedDate, nowRef.current, dayCutoffHour),
    [dayCutoffHour, selectedDate],
  );
  const maxTimeSeconds = useMemo(() => {
    if (selectedDate !== todayStr) return showSeconds ? 23 * 60 * 60 + 59 * 60 + 59 : 23 * 60 * 60 + 59 * 60;
    const date = new Date(maxTimestampForDate);
    if (dayCutoffHour > 0 && date.getHours() < dayCutoffHour) {
      return showSeconds ? 23 * 60 * 60 + 59 * 60 + 59 : 23 * 60 * 60 + 59 * 60;
    }
    const currentSeconds = getTimeOfDaySeconds(maxTimestampForDate);
    return showSeconds ? currentSeconds : Math.floor(currentSeconds / 60) * 60;
  }, [dayCutoffHour, maxTimestampForDate, selectedDate, showSeconds, todayStr]);

  useEffect(() => {
    const clampedEndSeconds = Math.min(endSeconds, maxTimeSeconds);
    if (clampedEndSeconds !== endSeconds) {
      setEndSeconds(clampedEndSeconds);
    }

    const clampedStartSeconds = Math.min(startSeconds, maxTimeSeconds);
    if (clampedStartSeconds !== startSeconds) {
      setStartSeconds(clampedStartSeconds);
    }
  }, [endSeconds, maxTimeSeconds, startSeconds]);

  const dirty = !saved && hasLogDraftChanges(logDraft, opened, maxTimeSeconds);
  useEffect(() => {
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [dirty, onDirtyChange]);

  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pending, setPending] = useState(false);
  const [pendingMoneyReward, setPendingMoneyReward] = useState<MoneyRewardPreview>();
  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current != null) clearTimeout(closeTimeoutRef.current);
    };
  }, []);

  const handleCollapseTime = useCallback(() => setTimePickerCollapsed(true), []);
  const handleInputBlur = useCallback(() => {}, []);
  const showFutureTimeToast = useCallback(() => {
    if (Platform.OS === 'android') ToastAndroid.show("Time can't be in the future. Set to now.", ToastAndroid.SHORT);
  }, []);
  const applyStartSeconds = useCallback(
    (nextSeconds: number) => {
      if (nextSeconds > maxTimeSeconds) showFutureTimeToast();
      const clampedSeconds = Math.min(nextSeconds, maxTimeSeconds);
      setStartSeconds(clampedSeconds);
    },
    [maxTimeSeconds, showFutureTimeToast],
  );

  /** "Use time" on a saved log: jump Date and Time to when it was saved; call again to go back to what was set. */
  const [savedMomentBackup, setSavedMomentBackup] = useState<{ date: string; seconds: number } | null>(null);
  const toggleSavedMoment = useCallback(() => {
    if (!pendingLog) return;
    if (savedMomentBackup) {
      setSelectedDate(savedMomentBackup.date);
      setEndSeconds(savedMomentBackup.seconds);
      setSavedMomentBackup(null);
      return;
    }
    setSavedMomentBackup({ date: selectedDate, seconds: endSeconds });
    setSelectedDate(toDateString(new Date(pendingLog.savedAt), dayCutoffHour));
    setEndSeconds(Math.floor(getTimeOfDaySeconds(pendingLog.savedAt) / 60) * 60);
  }, [dayCutoffHour, endSeconds, pendingLog, savedMomentBackup, selectedDate]);

  const applyEndSeconds = useCallback(
    (nextSeconds: number) => {
      if (nextSeconds > maxTimeSeconds) showFutureTimeToast();
      const clampedSeconds = Math.min(nextSeconds, maxTimeSeconds);
      setEndSeconds(clampedSeconds);
    },
    [maxTimeSeconds, showFutureTimeToast],
  );

  const startHour = Math.floor(startSeconds / 3600);
  const startMinute = Math.floor((startSeconds % 3600) / 60);
  const startSecond = startSeconds % 60;
  const endHour = Math.floor(endSeconds / 3600);
  const endMinute = Math.floor((endSeconds % 3600) / 60);
  const endSecond = endSeconds % 60;
  // An end time earlier than the start time means the log runs past midnight into the next day.
  const endsNextDay = showTimeRange && endSeconds < startSeconds;
  const durationMs = getTimeRangeDurationMs(startSeconds, endSeconds);
  const endDateLabel = useMemo(() => {
    if (!endsNextDay) return '';
    const startTs = timestampForDateTime(selectedDate, startHour, startMinute, dayCutoffHour);
    return formatEndDateLabel(
      getOvernightEndTimestamp(startTs, timestampForDateTime(selectedDate, endHour, endMinute, dayCutoffHour)),
    );
  }, [dayCutoffHour, endHour, endMinute, endsNextDay, selectedDate, startHour, startMinute]);
  const rewardHour = showTimeRange ? startHour : endHour;
  const rewardMinute = showTimeRange ? startMinute : endMinute;
  const rewardSecond = showSeconds && showTimeRange ? startSecond : 0;
  const rewardTimestamp = getLogFormTimestamp(
    selectedDate,
    rewardHour,
    rewardMinute,
    dayCutoffHour,
    maxTimestampForDate,
    rewardSecond,
  );
  const rewardLog: LogEntry = {
    id: editLogId ?? 'preview',
    timestamp: rewardTimestamp,
    ...(showTimeRange ? { endTimestamp: rewardTimestamp + durationMs } : {}),
  };
  // XP before the wake-up bonus (the Log button shows it) and the bonus on top (its own chip above the button)
  const earnedBaseXp = showTimeRange ? getBaseLogXp(rewardLog, behavior) : (getFlatLogXp(behavior) ?? XP_PER_LOG);
  const wakeMultiplier = behavior.xpEnabled ? getLogWakeMultiplier(rewardLog, behavior) : undefined;
  const wakeBonusXp = getBonusXp(earnedBaseXp, wakeMultiplier);
  const earnedXp = earnedBaseXp + wakeBonusXp;
  const originalMoneyRewardAmount =
    !moneyRewardsEnabled || behavior.moneyReward == null || behavior.type === 'neutral'
      ? undefined
      : getMoneyRewardForLog(rewardLog, behavior.moneyReward, behavior.durationXpEnabled === true) *
        (behavior.type === 'undesirable' ? -1 : 1);
  const moneyRewardMultiplier =
    originalMoneyRewardAmount == null ? undefined : getStarMoneyMultiplierForLog(behavior, rewardLog, dayCutoffHour);
  const moneyRewardAmount =
    originalMoneyRewardAmount == null || moneyRewardMultiplier == null
      ? undefined
      : originalMoneyRewardAmount * moneyRewardMultiplier;
  const hasReward = behavior.xpEnabled || moneyRewardAmount != null;
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  /** Time this log instead: start the timer now, or from the start time the user set in the expanded time picker. */
  const handleStartTimer = useCallback(() => {
    const now = Date.now();
    const startedAt = timePickerCollapsed
      ? now
      : Math.min(
          getLogFormTimestamp(
            selectedDate,
            showTimeRange ? startHour : endHour,
            showTimeRange ? startMinute : endMinute,
            dayCutoffHour,
            maxTimestampForDate,
            showSeconds && showTimeRange ? startSecond : 0,
          ),
          now,
        );
    useTimerStore.getState().start(behaviorId, startedAt, notes.trim() || undefined);
    // The timer carries the notes and the start on, so this form no longer holds them alone
    setOpened(current => ({ ...current, notes, date: selectedDate, startSeconds, endSeconds }));
    navigation.navigate('Timer');
  }, [
    behaviorId,
    dayCutoffHour,
    endHour,
    endMinute,
    maxTimestampForDate,
    navigation,
    notes,
    selectedDate,
    showSeconds,
    showTimeRange,
    startHour,
    startMinute,
    startSecond,
    startSeconds,
    endSeconds,
    timePickerCollapsed,
  ]);
  /** Remembers Manual vs Formula per behaviour (this one and every stacked one), so the next log opens the same way. */
  const rememberFormulaModes = useCallback(() => {
    const remember = (target: BehaviorEntry, typedKeys: readonly string[]) => {
      const next = getBehaviorRememberedTypedKeys(target, getBehaviorMetadataFields(target, categories), typedKeys);
      if (next) useBehaviorStore.getState().updateBehavior(target.id, { metadataTypedFormulaKeys: next });
    };
    remember(behavior, typedFormulaKeys);
    for (const stacked of stackedLogs) {
      const stackedBehavior = allBehaviors.find(b => b.id === stacked.behaviorId);
      if (stackedBehavior) {
        remember(
          stackedBehavior,
          getStackedTypedFormulaKeys(stacked, stackedBehavior, getBehaviorMetadataFields(stackedBehavior, categories)),
        );
      }
    }
  }, [allBehaviors, behavior, categories, stackedLogs, typedFormulaKeys]);
  const handleConfirm = useCallback(() => {
    const logHour = showTimeRange ? startHour : endHour;
    const logMinute = showTimeRange ? startMinute : endMinute;
    const logSecond = showSeconds && showTimeRange ? startSecond : 0;
    const rawStartTimestamp = getLogFormTimestamp(
      selectedDate,
      logHour,
      logMinute,
      dayCutoffHour,
      maxTimestampForDate,
      logSecond,
    );
    const rawEndTimestamp = getLogFormTimestamp(
      selectedDate,
      endHour,
      endMinute,
      dayCutoffHour,
      maxTimestampForDate,
      showSeconds ? endSecond : 0,
    );
    const overnightEndTimestamp = showTimeRange
      ? getOvernightEndTimestamp(rawStartTimestamp, rawEndTimestamp)
      : rawEndTimestamp;
    const endLimit = endsNextDay ? Math.max(maxTimestampForDate, nowRef.current.getTime()) : maxTimestampForDate;
    const endTimestamp = Math.min(overnightEndTimestamp, endLimit);
    const startTimestamp = Math.min(rawStartTimestamp, endTimestamp);
    const saveEndTimestamp = showTimeRange ? endTimestamp : undefined;

    const metadataOrUndefined = buildBehaviorFormMetadata({
      behavior,
      categoryFields,
      values: metadataValues,
      typedFormulaKeys,
      notes,
    });
    rememberFormulaModes();

    if (editLogId) {
      const virtualTaskField = categoryFields.find(field => field.key === MIGRATION_TASK_FIELD_KEY);
      if (category && virtualTaskField && !category.metadataFields?.some(field => field.key === virtualTaskField.key)) {
        if (metadataOrUndefined?.[virtualTaskField.key]) {
          useBehaviorStore.getState().updateCategoryMetadataFields(category.id, [...categoryFields]);
        }
      }
      updateLog(behaviorId, editLogId, startTimestamp, metadataOrUndefined, saveEndTimestamp, selectedCues);
      trackEvent('log_edited');
      if (subs.length > 0 && subId !== existingLog?.subId) {
        useBehaviorStore.getState().setLogSub(behaviorId, editLogId, subId);
      }
      // Logs saved together with this one follow its new time and cues.
      if (existingLog?.stackId) {
        useBehaviorStore
          .getState()
          .syncStackedLogs(
            existingLog.stackId,
            editLogId,
            existingLog.timestamp,
            startTimestamp,
            saveEndTimestamp,
            selectedCues,
          );
      }
      onSaved();
      return;
    }

    const checklistRun = checklistItem
      ? useChecklistsStore.getState().ensureRun(checklistItem.checklistId, todayStr)
      : undefined;
    const stackId = checklistRun?.stackId ?? (stackedLogs.length > 0 ? uuidv4() : undefined);
    const logId = logBehavior(behaviorId, startTimestamp, metadataOrUndefined, saveEndTimestamp, selectedCues, stackId);
    // Saving the log queued everything; take back what was unticked.
    if (queueLeftOutIds.length > 0) {
      useUpNextStore.getState().remove(queueLeftOutIds.map(id => getUpNextItemId(logId, id)));
    }
    trackEvent('log_saved', {
      stacked: stackedLogs.length > 0,
      fromChecklist: Boolean(checklistItem),
      fromTimer: timerStartTimestamp != null,
    });
    if (subId && subs.some(sub => sub.id === subId)) useBehaviorStore.getState().setLogSub(behaviorId, logId, subId);
    if (pendingLogId) usePendingLogsStore.getState().removePending(pendingLogId);
    if (batchPortion) useBehaviorStore.getState().setLogBatchPortion(behaviorId, logId, batchPortion.portionId);
    if (checklistItem) {
      useChecklistsStore
        .getState()
        .setTick(checklistItem.checklistId, checklistItem.itemId, { at: Date.now(), logId, behaviorId });
    }
    // Habit stack: every stacked behaviour shares the time, cues and notes, with its own metadata.
    for (const stacked of stackedLogs) {
      const stackedBehavior = allBehaviors.find(b => b.id === stacked.behaviorId);
      if (!stackedBehavior) continue;
      const stackedCategoryFields = getBehaviorMetadataFields(stackedBehavior, categories);
      logBehavior(
        stacked.behaviorId,
        startTimestamp,
        buildBehaviorFormMetadata({
          behavior: stackedBehavior,
          categoryFields: stackedCategoryFields,
          values: stacked.metadataValues,
          typedFormulaKeys: getStackedTypedFormulaKeys(stacked, stackedBehavior, stackedCategoryFields),
          notes,
        }),
        saveEndTimestamp,
        selectedCues,
        stackId,
      );
    }

    setSaved(true);
    const delay = hasReward ? REWARD_ANIMATION_MS : 0;
    if (delay > 0) {
      setPending(true);
      setPendingMoneyReward(
        moneyRewardAmount == null
          ? undefined
          : {
              amount: moneyRewardAmount,
              originalAmount: originalMoneyRewardAmount ?? moneyRewardAmount,
              multiplier: moneyRewardMultiplier ?? 1,
            },
      );
    }
    closeTimeoutRef.current = setTimeout(() => {
      setPending(false);
      setPendingMoneyReward(undefined);
      onSaved();
    }, delay);
  }, [
    allBehaviors,
    amountField,
    behavior.defaultMetadata,
    behaviorId,
    categories,
    checklistItem,
    batchPortion,
    editLogId,
    effectiveMetadataValues,
    endHour,
    endMinute,
    endSecond,
    endsNextDay,
    dayCutoffHour,
    existingLog,
    logBehavior,
    maxTimestampForDate,
    metadataFields,
    rememberFormulaModes,
    notes,
    onSaved,
    pendingLogId,
    queueLeftOutIds,
    selectedCues,
    selectedDate,
    showSeconds,
    showTimeRange,
    stackedLogs,
    startHour,
    startMinute,
    startSecond,
    subId,
    subs.length,
    updateLog,
    hasReward,
    moneyRewardAmount,
    moneyRewardMultiplier,
    originalMoneyRewardAmount,
  ]);

  /** Keep the entered details (amount, metadata, notes, cues) without logging; the time is set when it is finished. */
  const handleSaveForLater = useCallback(() => {
    usePendingLogsStore.getState().savePending({
      id: pendingLogId,
      behaviorId,
      metadataValues,
      notes,
      cues: selectedCues,
      stacked: stackedLogs.length > 0 ? stackedLogs : undefined,
    });
    onSaved();
  }, [behaviorId, metadataValues, notes, onSaved, pendingLogId, selectedCues, stackedLogs]);

  const handleDelete = useCallback(() => {
    if (!editLogId) return;
    Alert.alert('Remove Log', 'Remove this log entry?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          removeLog(behaviorId, editLogId);
          onSaved();
        },
      },
    ]);
  }, [behaviorId, editLogId, onSaved, removeLog]);

  const renderTimePicker = useCallback(
    (
      label: string,
      hour: number,
      minute: number,
      second: number,
      applySeconds: (nextSeconds: number) => void,
      options?: { compact?: boolean; suffix?: string },
    ) =>
      React.createElement(TimePicker, {
        label,
        compact: options?.compact,
        suffix: options?.suffix,
        hour,
        minute,
        second: showSeconds ? second : 0,
        maxHour: Math.floor(maxTimeSeconds / 3600),
        maxMinute: Math.floor((maxTimeSeconds % 3600) / 60),
        maxSecond:
          showSeconds &&
          hour === Math.floor(maxTimeSeconds / 3600) &&
          minute === Math.floor((maxTimeSeconds % 3600) / 60)
            ? maxTimeSeconds % 60
            : 59,
        showSeconds,
        passThroughOverMax: true,
        onTimeChange: applySeconds,
      }),
    [maxTimeSeconds, showSeconds],
  );

  /** A split from the "For" row replaces the log being edited, so leave the form. */
  const handleSplitDone = useCallback(() => onSaved(), [onSaved]);

  return {
    addStackedBehavior,
    handleSplitDone,
    amountField,
    amountOptedOut,
    applyEndSeconds,
    applyStartSeconds,
    behavior,
    calculatedMetadataFields,
    calculatedMetadataValues,
    visibleMetadataFields,
    durationMs,
    editLogId,
    effectiveMetadataValues,
    endDateLabel,
    endsNextDay,
    endHour,
    endMinute,
    endSecond,
    earnedXp,
    earnedBaseXp,
    wakeMultiplier,
    wakeBonusXp,
    rewardTimestamp,
    handleCollapseTime,
    handleConfirm,
    handleDelete,
    handleInputBlur,
    handleSaveForLater,
    handleStartTimer,
    hasTimerRange,
    manualMetadataFields,
    metadataFields,
    metadataValues,
    moneyRewardAmount: pendingMoneyReward?.amount ?? moneyRewardAmount,
    moneyRewardOriginalAmount: pendingMoneyReward?.originalAmount ?? originalMoneyRewardAmount,
    moneyRewardMultiplier: pendingMoneyReward?.multiplier ?? moneyRewardMultiplier,
    notes,
    notesRef,
    pending,
    progressByField,
    queueLeftOutIds,
    queueTargets,
    toggleQueueTarget,
    removeStackedBehavior,
    renderTimePicker,
    savedAt: pendingLog?.savedAt,
    savedMomentUsed: savedMomentBackup != null,
    selectedCues,
    selectedDate,
    setFormulaTyped,
    setMetadataValues,
    setNotes,
    setSelectedDate,
    setStackedFormulaTyped,
    setStackedMetadataValues,
    showTimeRange,
    showSeconds,
    startHour,
    startMinute,
    stackedLogs,
    startSecond,
    subId,
    setSubId,
    subs,
    existingLog,
    todayStr,
    toggleCue,
    toggleSavedMoment,
    typedFormulaKeys,
  };
}

export type BehaviorLogFormModel = ReturnType<typeof useBehaviorLogForm>;
