import AsyncStorage from '@react-native-async-storage/async-storage';
import { v4 as uuidv4 } from 'uuid';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { AppUsageSession, SiteSession } from '../types/app-usage';
import type {
  AutoTrackApp,
  AutoTrackMacApp,
  AutoTrackSite,
  BehaviorEntry,
  BehaviorRestTimer,
  BehaviorType,
  Category,
  CategoryRestTimer,
  CategoryTwoMinute,
  FoodStock,
  LogSource,
  MealBatch,
  MealRecipe,
  MealRecipeIngredient,
  MetadataField,
  Muscle,
  StarPeriod,
  SubBehavior,
} from '../types/behavior';
import type { CueRef } from '../types/cue';
import type { DeadlockMatch } from '../types/deadlock';
import type { HealthSleep } from '../types/health';
import type { AddTaskInput, TaskBug, TaskEntry } from '../types/task';
import { trackEvent } from '../utils/analytics';
import {
  mergeCloseAutoLogs,
  mergeSiteSessions,
  mergeTrackedSessionsIntoLogs,
  nextSyncedMark,
  siteMatchesDomain,
} from '../utils/app-usage-utils';
import { moveTracking } from '../utils/auto-track-utils';
import { getGroupKey } from '../utils/behavior-group-utils';
import { addMatchLogs, fillMatchDetails, getLastLogTimestamp } from '../utils/deadlock-utils';
import { mergeSleepIntoLogs } from '../utils/google-health-utils';
import {
  type JournalLogInput,
  withJournalGoal,
  withJournalLog,
  withSkippedJournalLog,
} from '../utils/journal-log-utils';
import { countOverlapsOnce } from '../utils/log-overlap-utils';
import { getLogEndTimestamp } from '../utils/log-utils';
import { applyMacBlocksToApp, type MacBlock } from '../utils/mac-usage-utils';
import { syncBatchIngredientLogs } from '../utils/meal-batch-utils';
import { addMealLog, moveMealIngredientLogs, removeMealIngredientLogs } from '../utils/meal-utils';
import { mergeBehaviorLogsInto } from '../utils/merge-logs-utils';
import {
  getLoggableDefaultMetadata,
  getMetadataRateBasis,
  getSelectedAmountMetadataField,
  NO_AMOUNT_FIELD_KEY,
  syncBehaviorLogMetadata,
} from '../utils/metadata-calculation-utils';
import { buildTaskLogMetadata } from '../utils/metadata-link-utils';
import type { SharedFieldTargets } from '../utils/metadata-share-utils';
import { applySharedMetadataFields } from '../utils/metadata-share-utils';
import { DEFAULT_MONEY_REWARD } from '../utils/money-utils';
import { getProtectedLogIds } from '../utils/protected-logs';
import type { SubMark } from '../utils/sub-behavior-utils';
import { applySubMarksToLogs, OTHER_SUB_ID, splitLogAt } from '../utils/sub-behavior-utils';
import { resolveChains } from '../utils/task-chain-utils';
import {
  convertTaskNamedNotes,
  TASK_NOTE_CUTOFF,
  type TaskNoteMigrationReport,
  undoTaskNoteConversion,
} from '../utils/task-note-migration-utils';
import { isTaskCompleteOnDate, timestampForTaskDate } from '../utils/task-utils';
import { toggleSkippedDate } from '../utils/weekly-goal-utils';
import { useCuesStore } from './cues-store';
import { useSettingsStore } from './settings-store';

interface BehaviorStore {
  behaviors: BehaviorEntry[];
  categories: Category[];
  tasks: TaskEntry[];
  /** What the one-time "task-name notes → Task field" migration did (see convertTaskNamedNotes). Undefined = never ran. */
  taskNoteMigration?: TaskNoteMigrationReport;
  /** Puts back the notes that migration moved into task links. */
  undoTaskNoteMigration: () => void;
  /** Emoji per behaviour group, keyed by lower-case group name (see `getGroupKey`). Missing = use a member's icon. */
  groupEmojis: Record<string, string>;
  setGroupEmoji: (groupName: string, emoji: string | undefined) => void;
  /** Adds the behaviour and returns its id. */
  addBehavior: (
    name: string,
    type: BehaviorType,
    icon?:
      | string
      | {
          uri: string;
        },
    cooldownMinutes?: number,
    cooldownType?: 'rest' | 'limit',
    categoryId?: string,
    cooldownUnit?: 'minutes' | 'hours' | 'days' | 'weeks',
    isPrivate?: boolean,
    defaultMetadata?: Record<string, number>,
    metadataAmountFieldKey?: string,
    starThresholds?: [number, number | null, number | null],
    starPeriod?: StarPeriod,
    starMoneyMultipliers?: BehaviorEntry['starMoneyMultipliers'],
    xpEnabled?: true,
    xpDecay?: BehaviorEntry['xpDecay'],
    cooldownEnabled?: boolean,
    durationXpEnabled?: true,
    hideTotalXp?: true,
    moneyReward?: BehaviorEntry['moneyReward'],
    autoTrackApp?: AutoTrackApp,
    autoTrackSite?: AutoTrackSite,
    group?: string,
    metadataRateBasis?: number,
    flatLogXp?: number,
    restTimer?: BehaviorRestTimer,
    wakeBonusOff?: true,
  ) => string;
  /** Creates the behaviour for a cooked batch (see `MealBatch`) and returns its id. */
  addBatchBehavior: (input: {
    name: string;
    icon?: string;
    type: BehaviorType;
    categoryId: string;
    metadataAmountFieldKey?: string;
    defaultMetadata: Record<string, number>;
    batch: MealBatch;
    /** Cooking time of the base behaviour (its stopped timer), logged there and linked to the new batch. */
    baseTime?: { start: number; end: number };
  }) => string;
  /** Creates a quick meal (see `MealRecipe`) and returns its id. */
  addMealBehavior: (input: {
    name: string;
    icon?: string;
    type: BehaviorType;
    categoryId?: string;
    meal: MealRecipe;
  }) => string;
  /** Logs a quick meal with these ingredients (its own by default), each getting a linked log. Returns the log's id. */
  logMeal: (mealId: string, ingredients?: MealRecipeIngredient[], timestamp?: number) => string;
  /** Sets how much of a food is at home, or forgets it (undefined). */
  setFoodStock: (behaviorId: string, stock: FoodStock | undefined) => void;
  updateBehaviorCooldown: (behaviorId: string, cooldownMinutes: number) => void;
  updateBehavior: (
    behaviorId: string,
    updates: {
      name?: string;
      type?: BehaviorType;
      icon?:
        | string
        | {
            uri: string;
          }
        | undefined;
      cooldownMinutes?: number;
      cooldownType?: 'rest' | 'limit';
      categoryId?: string | undefined;
      cooldownUnit?: 'minutes' | 'hours' | 'days' | 'weeks' | undefined;
      cooldownEnabled?: boolean;
      cooldownNotify?: boolean | undefined;
      private?: boolean;
      defaultMetadata?: Record<string, number>;
      metadataAmountFieldKey?: string;
      metadataRateBasis?: number | undefined;
      metadataTypedFormulaKeys?: string[] | undefined;
      starThresholds?: [number, number | null, number | null] | undefined;
      starPeriod?: StarPeriod | undefined;
      starMoneyMultipliers?: BehaviorEntry['starMoneyMultipliers'];
      xpEnabled?: true;
      xpDecay?: BehaviorEntry['xpDecay'];
      durationXpEnabled?: true;
      hideTotalXp?: true;
      flatLogXp?: number | undefined;
      wakeBonusOff?: true | undefined;
      timerLevelBarOff?: true | undefined;
      rankUpNotifyOff?: true | undefined;
      moneyReward?: BehaviorEntry['moneyReward'];
      autoTrackApp?: AutoTrackApp | undefined;
      autoTrackMacApp?: AutoTrackMacApp | undefined;
      autoTrackSite?: AutoTrackSite | undefined;
      autoTrackStopped?: Record<string, number> | undefined;
      group?: string | undefined;
      batch?: MealBatch;
      meal?: MealRecipe;
      restTimer?: BehaviorRestTimer | undefined;
      twoMinute?: boolean | undefined;
      muscles?: BehaviorEntry['muscles'];
      queueNext?: BehaviorEntry['queueNext'];
      autoLogPlaces?: BehaviorEntry['autoLogPlaces'];
    },
  ) => void;
  /** Turns app sessions and Firefox site visits into logs for behaviors that auto-track them, then marks them synced. */
  applyAppUsageSessions: (
    appSessions: AppUsageSession[],
    siteSessions: SiteSession[],
    syncedUntil: number,
    mediaSessions?: AppUsageSession[],
  ) => void;
  /**
   * Turns site visits from the browser extension into logs for behaviors that auto-track the site, then marks
   * them synced up to `syncedUntil`. A site the extension never synced counts visits from `fallbackStart` on.
   */
  applyBrowserSiteSessions: (
    siteSessions: SiteSession[],
    syncedUntil: number,
    fallbackStart: number,
    browserId: string,
  ) => void;
  /** Turns finished time from the Recupero Mac app into logs for behaviors that auto-track the app. */
  applyMacBlocks: (blocks: MacBlock[]) => void;
  /** One-time (and repeatable) clean-up: joins back-to-back auto logs closer than `gapMs`. */
  mergeCloseAppUsageLogs: (gapMs: number, protectedIds?: ReadonlySet<string>) => void;
  /** Phone and computer time logged at once counts once. Run after cloud sync brings another device's logs. */
  countOverlapsOnce: () => void;
  /** Moves another behavior's logs and auto-tracking into this one and archives it. */
  bringInTracker: (fromId: string, toId: string) => void;
  /** Replaces a behaviour's sub-behaviors; logs tagged with a removed sub become untagged. */
  setSubBehaviors: (behaviorId: string, subs: SubBehavior[]) => void;
  /** Links tasks to logs in a Task field (one-time "Match notes to tasks"); optionally clears notes. */
  linkLogTasks: (
    behaviorId: string,
    fieldKey: string,
    links: ReadonlyArray<{ logId: string; taskId: string; clearNotes: boolean }>,
  ) => void;
  /** Tags one log with a sub (undefined = untag). Marks it edited so overlay marks no longer retag it. */
  setLogSub: (behaviorId: string, logId: string, subId: string | undefined) => void;
  /** Saves how long the user rested before this log (rest timer). */
  setLogRestSec: (behaviorId: string, logId: string, restSec: number) => void;
  /** Marks a log as a full 2-minute timer of `sprintSec` seconds, so it counts for the best and last scores. */
  setLogSprintSec: (behaviorId: string, logId: string, sprintSec: number) => void;
  /** Cuts a timed log in two at `at` and tags each part. */
  splitLog: (
    behaviorId: string,
    logId: string,
    at: number,
    firstSubId: string | undefined,
    secondSubId: string | undefined,
  ) => void;
  /** Tags (and cuts) auto-tracked app logs with the subs picked on the overlay. */
  applySubMarks: (marks: SubMark[], fromTs: number) => void;
  /** Logs synced sleeps to a behaviour (deduped by data point id). Returns the updated imported ids. */
  applyHealthSleeps: (behaviorId: string, sleeps: HealthSleep[], importedIds: string[]) => string[];
  /** Adds a log (start to end) for each of `matches` that has none yet, and fills in hero/result/KDA on logs of `allMatches` that lack them. */
  addDeadlockMatchLogs: (behaviorId: string, matches: DeadlockMatch[], allMatches: DeadlockMatch[]) => void;
  /** Marks a log of a meal batch as one of its weighed portions. */
  setLogBatchPortion: (behaviorId: string, logId: string, portionId: string) => void;
  logBehavior: (
    id: string,
    timestamp?: number,
    metadata?: Record<string, string | number>,
    endTimestamp?: number,
    cues?: CueRef[],
    /** Links logs saved together with habit stacking. */
    stackId?: string,
    /** Set for logs made by automatic tracking. */
    source?: LogSource,
  ) => string;
  /** Makes or updates the day's log on the Journaling behaviour (see journal-log-utils). */
  saveJournalLog: (input: JournalLogInput) => void;
  /** Keeps the Journaling category's words goal the same as the journal's. */
  setJournalWordsGoal: (goal: number) => void;
  removeBehavior: (id: string) => void;
  /** Hides a behaviour from lists, pickers and suggestions without touching its logs. */
  archiveBehavior: (id: string) => void;
  unarchiveBehavior: (id: string) => void;
  /** Move every log of one behaviour into another; tasks linked to the source follow. Optionally archives the source. */
  mergeBehaviorLogs: (fromId: string, toId: string, archiveSource: boolean) => void;
  removeLog: (behaviorId: string, logId: string) => void;
  updateLog: (
    behaviorId: string,
    logId: string,
    timestamp: number,
    metadata?: Record<string, string | number>,
    endTimestamp?: number,
    /** Omit to keep the log's cues; pass [] to clear them. */
    cues?: CueRef[],
  ) => void;
  /** After editing a log, move the logs it was stacked with (same stackId, same start time) to its new time and cues. */
  syncStackedLogs: (
    stackId: string,
    excludeLogId: string,
    fromTimestamp: number,
    timestamp: number,
    endTimestamp?: number,
    cues?: CueRef[],
  ) => void;
  getBehaviorLogs: (behaviorId: string) => BehaviorEntry['logs'];
  addCategory: (name: string, emoji: string, metadataFields?: MetadataField[]) => void;
  removeCategory: (id: string) => void;
  updateCategory: (
    id: string,
    updates: {
      name?: string;
      emoji?: string;
      metadataFields?: MetadataField[];
      restTimer?: CategoryRestTimer | undefined;
      twoMinute?: CategoryTwoMinute | false | undefined;
      muscles?: Muscle[] | undefined;
    },
  ) => void;
  updateCategoryMetadataFields: (id: string, metadataFields: MetadataField[]) => void;
  /** Copies a category's fields into the categories ticked in `targets` and keeps those copies named the same. */
  syncSharedMetadataFields: (
    id: string,
    fields: MetadataField[],
    targets: SharedFieldTargets,
    previousTargets: SharedFieldTargets,
  ) => void;
  /** Leaves a date out of (or back in) the category's 7-day goal averages. */
  toggleCategoryGoalSkippedDate: (id: string, date: string) => void;
  /** Adds the task and returns its id. */
  addTask: (input: AddTaskInput) => string;
  updateTask: (
    taskId: string,
    updates: Partial<
      Pick<
        TaskEntry,
        | 'title'
        | 'stars'
        | 'scheduledDate'
        | 'source'
        | 'behaviorId'
        | 'placeId'
        | 'oneOffPlace'
        | 'placeDwellMin'
        | 'appPackage'
        | 'appLabel'
        | 'timed'
        | 'icon'
        | 'list'
        | 'startTime'
        | 'estimateMin'
        | 'nextTaskId'
        | 'drive'
        | 'driveEstimateMin'
        | 'deadline'
        | 'deadlineTime'
      >
    >,
  ) => void;
  /** `timed` (a running task timer) makes the completion log span that time instead of being a single tick. */
  toggleTaskCompletion: (taskId: string, dateStr: string, timed?: { start: number; end: number }) => void;
  /** Changes when a done task was done: its completion time and, if it has a log, that log's start and end. */
  /** Remembers a timer log as time spent on the task. */
  addTaskTimeLog: (taskId: string, logId: string) => void;
  setTaskDoneTime: (taskId: string, dateStr: string, start: number | undefined, end: number) => void;
  /** Makes an existing log the completion log of a done task (and its done time the log's end). */
  assignTaskLog: (taskId: string, dateStr: string, logId: string) => void;
  /** Marks a task done with a log that already exists (the timer's log), so ticking adds no second log. */
  completeTaskWithLog: (taskId: string, dateStr: string, logId: string | undefined, completedAt: number) => void;
  /** Starts (or stops, with undefined) the task's own timer, used by timed tasks without a behavior. */
  setTaskTimer: (taskId: string, startedAt: number | undefined) => void;
  /** Pick or unpick a task as one of "Today's 3" for the date. */
  toggleTaskFocus: (taskId: string, dateStr: string) => void;
  /** "Bugged me": log one more time the task's problem bothered the user. */
  addTaskBug: (taskId: string, bug: TaskBug) => void;
  removeTaskBug: (taskId: string, at: number) => void;
  /** Hides the "Add to Today's 3?" nudge until the task gets new bugs. */
  dismissTaskBugNudge: (taskId: string) => void;
  removeTask: (taskId: string) => void;
}

function applyBehaviorUpdates(
  state: Pick<BehaviorStore, 'behaviors' | 'categories'>,
  behaviorId: string,
  updates: Parameters<BehaviorStore['updateBehavior']>[1],
): BehaviorEntry[] {
  return state.behaviors.map(b => {
    if (b.id !== behaviorId) return b;

    const nextBehavior = { ...b, ...updates };
    const rateBasisChanged =
      Object.prototype.hasOwnProperty.call(updates, 'metadataRateBasis') &&
      getMetadataRateBasis(updates) !== getMetadataRateBasis(b);
    if (!Object.prototype.hasOwnProperty.call(updates, 'defaultMetadata') && !rateBasisChanged) return nextBehavior;

    const categoryId = Object.prototype.hasOwnProperty.call(updates, 'categoryId') ? updates.categoryId : b.categoryId;
    const category = categoryId ? state.categories.find(c => c.id === categoryId) : undefined;
    const fields = category?.metadataFields ?? [];
    const amountFieldKey = Object.prototype.hasOwnProperty.call(updates, 'metadataAmountFieldKey')
      ? updates.metadataAmountFieldKey
      : b.metadataAmountFieldKey;
    const amountField = getSelectedAmountMetadataField(fields, amountFieldKey, b.metadataQuantityUnit);

    return {
      ...nextBehavior,
      logs: b.logs.map(log =>
        log.batchBehaviorId
          ? log
          : {
              ...log,
              metadata: syncBehaviorLogMetadata({
                metadata: log.metadata,
                fields,
                previousDefaultMetadata: b.defaultMetadata,
                defaultMetadata: nextBehavior.defaultMetadata,
                amountField,
                rateBasis: nextBehavior.metadataRateBasis,
              }),
            },
      ),
    };
  });
}

export const useBehaviorStore = create<BehaviorStore>()(
  persist(
    (set, get) => ({
      behaviors: [],
      categories: [],
      tasks: [],
      undoTaskNoteMigration: () =>
        set(state => ({
          behaviors: undoTaskNoteConversion(state.behaviors, state.categories),
          taskNoteMigration: undefined,
        })),
      groupEmojis: {},
      setGroupEmoji: (groupName, emoji) =>
        set(state => {
          const key = getGroupKey(groupName);
          if (!key) return state;
          const { [key]: _previous, ...rest } = state.groupEmojis ?? {};
          return { groupEmojis: emoji ? { ...rest, [key]: emoji } : rest };
        }),
      addBatchBehavior: input => {
        const id = uuidv4();
        const { baseTime } = input;
        const baseId = input.batch.baseBehaviorId;
        set(state => ({
          behaviors: syncBatchIngredientLogs(
            [
              ...state.behaviors.map(behavior =>
                baseTime && behavior.id === baseId
                  ? {
                      ...behavior,
                      lastTimestamp: Math.max(behavior.lastTimestamp ?? 0, baseTime.end),
                      logs: [
                        ...behavior.logs,
                        {
                          id: uuidv4(),
                          timestamp: baseTime.start,
                          endTimestamp: baseTime.end,
                          metadata: {},
                          cookBatchId: id,
                        },
                      ],
                    }
                  : behavior,
              ),
              {
                id,
                name: input.name,
                type: input.type,
                icon: input.icon,
                categoryId: input.categoryId,
                lastTimestamp: null,
                metadata: {},
                defaultMetadata: input.defaultMetadata,
                metadataAmountFieldKey: input.metadataAmountFieldKey,
                logs: [],
                cooldownMinutes: 0,
                cooldownType: 'rest',
                batch: input.batch,
              },
            ],
            state.categories,
            id,
            uuidv4,
          ),
        }));
        return id;
      },
      addMealBehavior: input => {
        const id = uuidv4();
        set(state => ({
          behaviors: [
            ...state.behaviors,
            {
              id,
              name: input.name,
              type: input.type,
              icon: input.icon,
              categoryId: input.categoryId,
              lastTimestamp: null,
              metadata: {},
              // A meal has no amount of its own: its macros come from the ingredients of each log.
              metadataAmountFieldKey: NO_AMOUNT_FIELD_KEY,
              logs: [],
              cooldownMinutes: 0,
              cooldownType: 'rest',
              meal: input.meal,
            },
          ],
        }));
        return id;
      },
      logMeal: (mealId, ingredients, timestamp = Date.now()) => {
        const logId = uuidv4();
        set(state => ({
          behaviors: addMealLog(state.behaviors, state.categories, {
            mealId,
            log: { id: logId, timestamp, metadata: {} },
            ingredients,
            makeId: uuidv4,
          }),
        }));
        return logId;
      },
      setFoodStock: (behaviorId, stock) =>
        set(state => ({
          behaviors: state.behaviors.map(behavior => (behavior.id === behaviorId ? { ...behavior, stock } : behavior)),
        })),
      addBehavior: (
        name,
        type,
        icon,
        cooldownMinutes = 0,
        cooldownType = 'rest',
        categoryId,
        cooldownUnit,
        isPrivate = false,
        defaultMetadata,
        metadataAmountFieldKey,
        starThresholds,
        starPeriod,
        starMoneyMultipliers,
        xpEnabled,
        xpDecay,
        cooldownEnabled,
        durationXpEnabled,
        hideTotalXp,
        moneyReward,
        autoTrackApp,
        autoTrackSite,
        group,
        metadataRateBasis,
        flatLogXp,
        restTimer,
        wakeBonusOff,
      ) => {
        const id = uuidv4();
        set(state => ({
          behaviors: [
            ...state.behaviors,
            {
              id,
              name,
              type,
              icon,
              categoryId,
              private: isPrivate,
              lastTimestamp: null,
              metadata: {},
              defaultMetadata,
              metadataAmountFieldKey,
              metadataRateBasis,
              logs: [],
              cooldownMinutes,
              cooldownType,
              cooldownUnit,
              cooldownEnabled,
              starThresholds,
              starPeriod,
              starMoneyMultipliers,
              xpEnabled: xpEnabled ?? (autoTrackApp || autoTrackSite ? true : undefined),
              xpDecay,
              durationXpEnabled: durationXpEnabled ?? (autoTrackApp || autoTrackSite ? true : undefined),
              hideTotalXp,
              ...(flatLogXp != null ? { flatLogXp } : {}),
              moneyReward,
              autoTrackApp,
              autoTrackSite,
              ...(group ? { group } : {}),
              ...(restTimer != null ? { restTimer } : {}),
              ...(wakeBonusOff ? { wakeBonusOff } : {}),
            },
          ],
        }));
        return id;
      },
      setLogBatchPortion: (behaviorId, logId, portionId) =>
        set(state => ({
          behaviors: state.behaviors.map(behavior =>
            behavior.id === behaviorId
              ? {
                  ...behavior,
                  logs: behavior.logs.map(log => (log.id === logId ? { ...log, batchPortionId: portionId } : log)),
                }
              : behavior,
          ),
        })),
      logBehavior: (id, timestamp, metadata = {}, endTimestamp, cues, stackId, source) => {
        const logId = uuidv4();
        if (get().behaviors.some(behavior => behavior.id === id && behavior.meal)) {
          set(state => ({
            behaviors: addMealLog(state.behaviors, state.categories, {
              mealId: id,
              log: {
                id: logId,
                timestamp: timestamp ?? Date.now(),
                endTimestamp,
                metadata,
                ...(cues && cues.length > 0 ? { cues } : {}),
                ...(stackId ? { stackId } : {}),
              },
              makeId: uuidv4,
            }),
          }));
          return logId;
        }
        set(state => ({
          behaviors: state.behaviors.map(t => {
            if (t.id !== id) return t;
            const newTimestamp = timestamp ?? Date.now();
            const logLastTimestamp = endTimestamp ?? newTimestamp;
            return {
              ...t,
              lastTimestamp: t.lastTimestamp === null ? logLastTimestamp : Math.max(t.lastTimestamp, logLastTimestamp),
              metadata: {
                ...t.metadata,
                ...metadata,
              },
              logs: [
                ...t.logs,
                {
                  id: logId,
                  timestamp: newTimestamp,
                  endTimestamp,
                  metadata,
                  ...(cues && cues.length > 0 ? { cues } : {}),
                  ...(stackId ? { stackId } : {}),
                  ...(source ? { source } : {}),
                },
              ],
            };
          }),
        }));
        return logId;
      },
      saveJournalLog: input => set(state => withJournalLog(state, input)),
      setJournalWordsGoal: goal => set(state => ({ categories: withJournalGoal(state.categories, goal) })),
      applyAppUsageSessions: (appSessions, siteSessions, syncedUntil, mediaSessions = []) => {
        const mergeGapMs = useSettingsStore.getState().appLogMergeGapMin * 60_000;
        const protectedIds = getProtectedLogIds();
        set(state => ({
          behaviors: state.behaviors.map(b => {
            const { autoTrackApp: app, autoTrackSite: site } = b;
            if (!app && !site) return b;
            let logs = b.logs;
            let appMark = app?.syncedUntil;
            let siteMark = site?.syncedUntil;
            if (app) {
              const sessions = (app.mediaOnly ? mediaSessions : appSessions).filter(
                session => session.packageName === app.packageName,
              );
              const before = logs;
              logs = mergeTrackedSessionsIntoLogs(logs, sessions, app.syncedUntil, () => uuidv4(), {
                gapMs: mergeGapMs,
              }).logs;
              appMark = nextSyncedMark(app.syncedUntil, syncedUntil, logs !== before);
            }
            if (site) {
              const sessions = siteSessions.filter(session => siteMatchesDomain(session.host, site.domain));
              const before = logs;
              logs = mergeTrackedSessionsIntoLogs(logs, sessions, site.syncedUntil, () => uuidv4(), {
                source: 'site-visit',
                gapMs: mergeGapMs,
              }).logs;
              siteMark = nextSyncedMark(site.syncedUntil, syncedUntil, logs !== before);
            }
            logs = countOverlapsOnce({ ...b, logs }, { protectedIds });
            // Nothing new: keep the same object, so lists don't redraw and nothing is saved or uploaded
            if (logs === b.logs && appMark === app?.syncedUntil && siteMark === site?.syncedUntil) return b;
            return {
              ...b,
              lastTimestamp:
                logs === b.logs
                  ? b.lastTimestamp
                  : Math.max(b.lastTimestamp ?? 0, ...logs.map(log => getLogEndTimestamp(log))),
              logs,
              autoTrackApp: app && appMark !== app.syncedUntil ? { ...app, syncedUntil: appMark as number } : app,
              autoTrackSite:
                site && siteMark !== site.syncedUntil ? { ...site, syncedUntil: siteMark as number } : site,
            };
          }),
        }));
      },
      applyBrowserSiteSessions: (siteSessions, syncedUntil, fallbackStart, browserId) => {
        const mergeGapMs = useSettingsStore.getState().appLogMergeGapMin * 60_000;
        const protectedIds = getProtectedLogIds();
        set(state => ({
          behaviors: state.behaviors.map(b => {
            const site = b.autoTrackSite;
            if (!site || b.archivedAt != null) return b;
            const firstStart = site.computerSyncedUntil ?? fallbackStart;
            const mark = site.computerMarks?.[browserId];
            const from = mark ?? firstStart;
            // Joined first, so many stretches under a minute still add up to a log
            const sessions = mergeSiteSessions(
              siteSessions
                .filter(session => siteMatchesDomain(session.host, site.domain))
                .map(session => ({ ...session, host: site.domain })),
            );
            // The id comes from the visit, so two open tabs logging it end up with one log after sync
            const createId = (session: { start: number }) => {
              const id = `visit-${b.id}-${session.start}`;
              return b.logs.some(log => log.id === id) ? uuidv4() : id;
            };
            const { logs: visited } = mergeTrackedSessionsIntoLogs(b.logs, sessions, from, createId, {
              source: 'browser-visit',
              gapMs: mergeGapMs,
            });
            const until = nextSyncedMark(from, syncedUntil, visited !== b.logs);
            const logs = countOverlapsOnce({ ...b, logs: visited }, { protectedIds });
            if (logs === b.logs && until === mark) return b;
            return {
              ...b,
              lastTimestamp:
                logs === b.logs
                  ? b.lastTimestamp
                  : Math.max(b.lastTimestamp ?? 0, ...logs.map(log => getLogEndTimestamp(log))),
              logs,
              autoTrackSite: {
                ...site,
                computerSyncedUntil: firstStart,
                computerMarks: { ...site.computerMarks, [browserId]: until },
              },
            };
          }),
        }));
      },
      applyMacBlocks: blocks =>
        set(state => {
          const protectedIds = getProtectedLogIds();
          let changed = false;
          const behaviors = state.behaviors.map(b => {
            const app = b.autoTrackMacApp;
            if (!app || b.archivedAt != null) return b;
            const { logs, app: next } = applyMacBlocksToApp(b.logs, blocks, app);
            if (next === app) return b;
            changed = true;
            return {
              ...b,
              lastTimestamp:
                logs === b.logs
                  ? b.lastTimestamp
                  : Math.max(b.lastTimestamp ?? 0, ...logs.map(log => getLogEndTimestamp(log))),
              logs: countOverlapsOnce({ ...b, logs }, { protectedIds }),
              autoTrackMacApp: next,
            };
          });
          return changed ? { behaviors } : state;
        }),
      countOverlapsOnce: () => {
        const protectedIds = getProtectedLogIds();
        set(state => {
          let changed = false;
          const behaviors = state.behaviors.map(b => {
            if (!b.autoTrackApp && !b.autoTrackMacApp && !b.autoTrackSite) return b;
            const logs = countOverlapsOnce(b, { protectedIds });
            if (logs === b.logs) return b;
            changed = true;
            return { ...b, logs };
          });
          return changed ? { behaviors } : state;
        });
      },
      setSubBehaviors: (behaviorId, subs) =>
        set(state => ({
          behaviors: state.behaviors.map(b => {
            if (b.id !== behaviorId) return b;
            const ids = new Set(subs.map(sub => sub.id));
            const logs = b.logs.some(log => log.subId && !ids.has(log.subId))
              ? b.logs.map(log => (log.subId && !ids.has(log.subId) ? { ...log, subId: undefined } : log))
              : b.logs;
            return { ...b, subBehaviors: subs.length > 0 ? subs : undefined, logs };
          }),
        })),
      linkLogTasks: (behaviorId, fieldKey, links) => {
        const byLog = new Map(links.map(link => [link.logId, link]));
        set(state => ({
          behaviors: state.behaviors.map(b =>
            b.id !== behaviorId
              ? b
              : {
                  ...b,
                  logs: b.logs.map(log => {
                    const link = byLog.get(log.id);
                    if (!link) return log;
                    const metadata: Record<string, string | number> = { ...log.metadata, [fieldKey]: link.taskId };
                    if (link.clearNotes) delete metadata.notes;
                    return { ...log, metadata };
                  }),
                },
          ),
        }));
      },
      setLogSub: (behaviorId, logId, subId) =>
        set(state => ({
          behaviors: state.behaviors.map(b =>
            b.id !== behaviorId
              ? b
              : {
                  ...b,
                  logs: b.logs.map(log => (log.id === logId ? { ...log, subId, editedAt: Date.now() } : log)),
                },
          ),
        })),
      setLogRestSec: (behaviorId, logId, restSec) =>
        set(state => ({
          behaviors: state.behaviors.map(b =>
            b.id !== behaviorId ? b : { ...b, logs: b.logs.map(log => (log.id === logId ? { ...log, restSec } : log)) },
          ),
        })),
      setLogSprintSec: (behaviorId, logId, sprintSec) =>
        set(state => ({
          behaviors: state.behaviors.map(b =>
            b.id !== behaviorId
              ? b
              : { ...b, logs: b.logs.map(log => (log.id === logId ? { ...log, sprintSec } : log)) },
          ),
        })),
      splitLog: (behaviorId, logId, at, firstSubId, secondSubId) =>
        set(state => ({
          behaviors: state.behaviors.map(b => {
            if (b.id !== behaviorId) return b;
            const index = b.logs.findIndex(log => log.id === logId);
            const parts = index >= 0 ? splitLogAt(b.logs[index], at, uuidv4()) : undefined;
            if (!parts) return b;
            const editedAt = Date.now();
            const logs = [...b.logs];
            logs.splice(
              index,
              1,
              { ...parts[0], subId: firstSubId, editedAt },
              { ...parts[1], subId: secondSubId, editedAt },
            );
            return { ...b, logs };
          }),
        })),
      applySubMarks: (marks, fromTs) =>
        set(state => {
          let changed = false;
          const behaviors = state.behaviors.map(b => {
            const app = b.autoTrackApp;
            if (!app || !b.subBehaviors?.length) return b;
            const own = marks.filter(mark => mark.packageName === app.packageName);
            const result = applySubMarksToLogs(
              b.logs,
              own,
              new Set([...b.subBehaviors.map(sub => sub.id), OTHER_SUB_ID]),
              fromTs,
              uuidv4,
            );
            if (!result.changed) return b;
            changed = true;
            return { ...b, logs: result.logs };
          });
          return changed ? { behaviors } : state;
        }),
      mergeCloseAppUsageLogs: (gapMs, protectedIds) =>
        set(state => {
          let changed = false;
          const behaviors = state.behaviors.map(b => {
            if (!b.autoTrackApp && !b.autoTrackMacApp && !b.autoTrackSite) return b;
            const result = mergeCloseAutoLogs(b.logs, gapMs, protectedIds);
            if (!result.changed) return b;
            changed = true;
            return { ...b, logs: result.logs };
          });
          return changed ? { behaviors } : state;
        }),
      applyHealthSleeps: (behaviorId, sleeps, importedIds) => {
        const behavior = get().behaviors.find(b => b.id === behaviorId);
        if (!behavior) return importedIds;
        const result = mergeSleepIntoLogs(behavior.logs, sleeps, importedIds, uuidv4);
        if (result.changed) {
          set(state => ({
            behaviors: state.behaviors.map(b =>
              b.id === behaviorId
                ? {
                    ...b,
                    logs: result.logs,
                    lastTimestamp: Math.max(b.lastTimestamp ?? 0, ...result.logs.map(log => getLogEndTimestamp(log))),
                  }
                : b,
            ),
          }));
        }
        return result.importedIds;
      },
      addDeadlockMatchLogs: (behaviorId, matches, allMatches) => {
        const behavior = get().behaviors.find(b => b.id === behaviorId);
        if (!behavior) return;
        const logs = fillMatchDetails(addMatchLogs(behavior.logs, matches, uuidv4), allMatches);
        if (logs === behavior.logs) return;
        set(state => ({
          behaviors: state.behaviors.map(b =>
            b.id === behaviorId
              ? { ...b, logs, lastTimestamp: Math.max(b.lastTimestamp ?? 0, getLastLogTimestamp(logs) ?? 0) }
              : b,
          ),
        }));
      },
      removeBehavior: id =>
        set(state => {
          useCuesStore.getState().removeBehaviorReferences(id);
          return {
            behaviors: state.behaviors.filter(t => t.id !== id),
            tasks: (state.tasks ?? []).map(task =>
              task.behaviorId === id ? { ...task, behaviorId: undefined } : task,
            ),
          };
        }),
      archiveBehavior: id =>
        set(state => ({
          behaviors: state.behaviors.map(b => (b.id === id ? { ...b, archivedAt: Date.now() } : b)),
        })),
      unarchiveBehavior: id =>
        set(state => ({
          behaviors: state.behaviors.map(b => {
            if (b.id !== id) return b;
            const { archivedAt: _archivedAt, ...rest } = b;
            return rest;
          }),
        })),
      mergeBehaviorLogs: (fromId, toId, archiveSource) =>
        set(state => ({
          behaviors: mergeBehaviorLogsInto(state.behaviors, state.categories, fromId, toId, archiveSource, Date.now()),
          tasks: (state.tasks ?? []).map(task => (task.behaviorId === fromId ? { ...task, behaviorId: toId } : task)),
        })),
      bringInTracker: (fromId, toId) =>
        set(state => {
          const from = state.behaviors.find(b => b.id === fromId);
          if (!from || fromId === toId || !state.behaviors.some(b => b.id === toId)) return state;
          const now = Date.now();
          const merged = mergeBehaviorLogsInto(state.behaviors, state.categories, fromId, toId, true, now);
          return {
            behaviors: moveTracking(merged, from, toId, getProtectedLogIds(), now),
            tasks: (state.tasks ?? []).map(task => (task.behaviorId === fromId ? { ...task, behaviorId: toId } : task)),
          };
        }),
      removeLog: (behaviorId, logId) =>
        set(state => ({
          behaviors: removeMealIngredientLogs(state.behaviors, logId).map(b =>
            b.id === behaviorId
              ? {
                  ...withSkippedJournalLog(b, logId),
                  logs: b.logs.filter(log => log.id !== logId),
                  lastTimestamp:
                    b.logs.filter(log => log.id !== logId).length > 0
                      ? Math.max(...b.logs.filter(log => log.id !== logId).map(log => getLogEndTimestamp(log)))
                      : null,
                }
              : b,
          ),
        })),
      updateBehaviorCooldown: (behaviorId, cooldownMinutes) =>
        set(state => ({
          behaviors: state.behaviors.map(b =>
            b.id === behaviorId
              ? {
                  ...b,
                  cooldownMinutes,
                }
              : b,
          ),
        })),
      updateBehavior: (behaviorId, updates) =>
        set(state => {
          const updated = applyBehaviorUpdates(state, behaviorId, updates);
          return {
            behaviors: updates.batch ? syncBatchIngredientLogs(updated, state.categories, behaviorId, uuidv4) : updated,
          };
        }),
      addCategory: (name, emoji, metadataFields) =>
        set(state => ({
          categories: [
            ...state.categories,
            {
              id: uuidv4(),
              name,
              emoji,
              metadataFields,
            },
          ],
        })),
      removeCategory: id =>
        set(state => ({
          categories: state.categories.filter(c => c.id !== id),
          behaviors: state.behaviors.map(b => (b.categoryId === id ? { ...b, categoryId: undefined } : b)),
        })),
      updateCategory: (id, updates) =>
        set(state => ({
          categories: state.categories.map(c => (c.id === id ? { ...c, ...updates } : c)),
        })),
      toggleCategoryGoalSkippedDate: (id, date) =>
        set(state => ({
          categories: state.categories.map(c =>
            c.id === id ? { ...c, goalSkippedDates: toggleSkippedDate(c.goalSkippedDates, date) } : c,
          ),
        })),
      updateCategoryMetadataFields: (id, metadataFields) =>
        set(state => ({
          categories: state.categories.map(c => (c.id === id ? { ...c, metadataFields } : c)),
        })),
      syncSharedMetadataFields: (id, fields, targets, previousTargets) =>
        set(state => ({
          categories: applySharedMetadataFields(state.categories, id, fields, targets, previousTargets),
        })),
      addTask: input => {
        const id = input.id ?? uuidv4();
        if (input.id && (get().tasks ?? []).some(task => task.id === id)) return id;
        set(state => ({
          tasks: resolveChains([
            ...(state.tasks ?? []),
            {
              id,
              title: input.title,
              scheduledDate: input.scheduledDate,
              stars: input.stars,
              source: input.source,
              behaviorId: input.behaviorId,
              placeId: input.placeId,
              oneOffPlace: input.oneOffPlace,
              placeDwellMin: input.placeDwellMin,
              appPackage: input.appPackage,
              appLabel: input.appLabel,
              timed: input.timed,
              icon: input.icon,
              list: input.list,
              startTime: input.startTime,
              estimateMin: input.estimateMin,
              nextTaskId: input.nextTaskId,
              deadline: input.deadline,
              deadlineTime: input.deadlineTime,
              ...(input.inventoryItemId ? { inventoryItemId: input.inventoryItemId } : {}),
              completedDates: [],
              completedAtByDate: undefined,
              createdAt: Date.now(),
            },
          ]),
        }));
        return id;
      },
      updateTask: (taskId, updates) =>
        set(state => {
          const task = (state.tasks ?? []).find(candidate => candidate.id === taskId);
          if (!task) return state;

          const safeUpdates =
            task.completedDates.length > 0 ? { ...updates, behaviorId: task.behaviorId, source: task.source } : updates;
          const nextTaskId = 'nextTaskId' in safeUpdates ? safeUpdates.nextTaskId : task.nextTaskId;
          return {
            tasks: resolveChains(
              (state.tasks ?? []).map(candidate => {
                if (candidate.id === taskId) return { ...candidate, ...safeUpdates };
                // A task is the next step of only one task.
                return nextTaskId && candidate.nextTaskId === nextTaskId
                  ? { ...candidate, nextTaskId: undefined }
                  : candidate;
              }),
            ),
          };
        }),
      addTaskBug: (taskId, bug) =>
        set(state => ({
          tasks: (state.tasks ?? []).map(task =>
            task.id === taskId ? { ...task, bugs: [...(task.bugs ?? []), bug].sort((a, b) => a.at - b.at) } : task,
          ),
        })),
      removeTaskBug: (taskId, at) =>
        set(state => ({
          tasks: (state.tasks ?? []).map(task => {
            if (task.id !== taskId) return task;
            const bugs = (task.bugs ?? []).filter(bug => bug.at !== at);
            return { ...task, bugs: bugs.length > 0 ? bugs : undefined };
          }),
        })),
      dismissTaskBugNudge: taskId =>
        set(state => ({
          tasks: (state.tasks ?? []).map(task =>
            task.id === taskId ? { ...task, bugNudgeDismissedAt: Date.now() } : task,
          ),
        })),
      toggleTaskFocus: (taskId, dateStr) =>
        set(state => ({
          tasks: (state.tasks ?? []).map(task => {
            if (task.id !== taskId) return task;
            const focusDates = task.focusDates ?? [];
            const next = focusDates.includes(dateStr)
              ? focusDates.filter(date => date !== dateStr)
              : [...focusDates, dateStr];
            return { ...task, focusDates: next.length > 0 ? next : undefined };
          }),
        })),
      setTaskDoneTime: (taskId, dateStr, start, end) =>
        set(state => {
          const task = (state.tasks ?? []).find(candidate => candidate.id === taskId);
          if (!task) return state;
          const logId = task.completionLogIds?.[dateStr];
          const tasks = (state.tasks ?? []).map(candidate =>
            candidate.id === taskId
              ? {
                  ...candidate,
                  completedAtByDate: { ...(candidate.completedAtByDate ?? {}), [dateStr]: end },
                  ...(logId
                    ? {}
                    : {
                        completedStartByDate: Object.fromEntries(
                          Object.entries({
                            ...(candidate.completedStartByDate ?? {}),
                            [dateStr]: start != null && start < end ? start : undefined,
                          }).filter(([, value]) => value != null),
                        ) as Record<string, number>,
                      }),
                }
              : candidate,
          );
          if (!logId || !task.behaviorId) return { tasks };
          const spans = start != null && start < end;
          const behaviors = state.behaviors.map(b =>
            b.id !== task.behaviorId
              ? b
              : {
                  ...b,
                  logs: b.logs.map(log =>
                    log.id === logId
                      ? {
                          ...log,
                          timestamp: spans ? start : end,
                          endTimestamp: spans ? end : undefined,
                          ...(log.source ? { editedAt: Date.now() } : {}),
                        }
                      : log,
                  ),
                  lastTimestamp: Math.max(...b.logs.map(log => (log.id === logId ? end : getLogEndTimestamp(log)))),
                },
          );
          return { tasks, behaviors };
        }),
      assignTaskLog: (taskId, dateStr, logId) =>
        set(state => {
          const task = (state.tasks ?? []).find(candidate => candidate.id === taskId);
          const log = task?.behaviorId
            ? state.behaviors.find(b => b.id === task.behaviorId)?.logs.find(candidate => candidate.id === logId)
            : undefined;
          if (!task || !log) return state;
          return {
            tasks: (state.tasks ?? []).map(candidate =>
              candidate.id === taskId
                ? {
                    ...candidate,
                    completionLogIds: { ...(candidate.completionLogIds ?? {}), [dateStr]: logId },
                    completedAtByDate: { ...(candidate.completedAtByDate ?? {}), [dateStr]: getLogEndTimestamp(log) },
                  }
                : candidate,
            ),
          };
        }),
      addTaskTimeLog: (taskId, logId) =>
        set(state => ({
          tasks: (state.tasks ?? []).map(task =>
            task.id === taskId && !(task.timeLogIds ?? []).includes(logId)
              ? { ...task, timeLogIds: [...(task.timeLogIds ?? []), logId] }
              : task,
          ),
        })),
      setTaskTimer: (taskId, startedAt) =>
        set(state => ({
          tasks: (state.tasks ?? []).map(task => (task.id === taskId ? { ...task, timerStartedAt: startedAt } : task)),
        })),
      completeTaskWithLog: (taskId, dateStr, logId, completedAt) => {
        const task = (get().tasks ?? []).find(t => t.id === taskId);
        if (task && !isTaskCompleteOnDate(task, dateStr)) trackEvent('task_completed', { withLog: Boolean(logId) });
        set(state => ({
          tasks: (state.tasks ?? []).map(task => {
            if (task.id !== taskId || isTaskCompleteOnDate(task, dateStr)) return task;
            return {
              ...task,
              completedDates: [...task.completedDates, dateStr],
              completedAtByDate: { ...(task.completedAtByDate ?? {}), [dateStr]: completedAt },
              completionLogIds: logId ? { ...(task.completionLogIds ?? {}), [dateStr]: logId } : task.completionLogIds,
            };
          }),
        }));
      },
      toggleTaskCompletion: (taskId, dateStr, timed) =>
        set(state => {
          const task = (state.tasks ?? []).find(t => t.id === taskId);
          if (!task) return state;
          if (!isTaskCompleteOnDate(task, dateStr)) trackEvent('task_completed', { timed: Boolean(timed) });

          const wasComplete = isTaskCompleteOnDate(task, dateStr);
          const logIdToRemove = wasComplete ? task.completionLogIds?.[dateStr] : undefined;
          const logIdToAdd = !wasComplete && task.behaviorId ? uuidv4() : undefined;
          const dayCutoffHour = useSettingsStore.getState().dayCutoffHour;
          const ownTimerStart = !wasComplete && !task.behaviorId ? task.timerStartedAt : undefined;
          const taskTimestamp =
            ownTimerStart != null
              ? Date.now()
              : timed && !wasComplete
                ? timed.end
                : timestampForTaskDate(dateStr, dayCutoffHour);
          const logStart = timed && !wasComplete ? timed.start : taskTimestamp;

          const tasks = (state.tasks ?? []).map(t => {
            if (t.id !== taskId) return t;
            if (wasComplete) {
              const { [dateStr]: _removedLogId, ...remainingLogIds } = t.completionLogIds ?? {};
              const { [dateStr]: _removedCompletedAt, ...remainingCompletedAt } = t.completedAtByDate ?? {};
              const { [dateStr]: _removedStart, ...remainingStarts } = t.completedStartByDate ?? {};
              return {
                ...t,
                completedStartByDate: Object.keys(remainingStarts).length > 0 ? remainingStarts : undefined,
                completedDates: t.completedDates.filter(date => date !== dateStr),
                completedAtByDate: Object.keys(remainingCompletedAt).length > 0 ? remainingCompletedAt : undefined,
                completionLogIds: Object.keys(remainingLogIds).length > 0 ? remainingLogIds : undefined,
              };
            }
            return {
              ...t,
              timerStartedAt: undefined,
              completedStartByDate:
                ownTimerStart != null
                  ? { ...(t.completedStartByDate ?? {}), [dateStr]: ownTimerStart }
                  : t.completedStartByDate,
              completedDates: [...t.completedDates, dateStr],
              completedAtByDate: {
                ...(t.completedAtByDate ?? {}),
                [dateStr]: taskTimestamp,
              },
              completionLogIds: logIdToAdd
                ? {
                    ...(t.completionLogIds ?? {}),
                    [dateStr]: logIdToAdd,
                  }
                : t.completionLogIds,
            };
          });

          const behaviors =
            task.behaviorId && logIdToAdd
              ? state.behaviors.map(b => {
                  if (b.id !== task.behaviorId) return b;
                  const category = b.categoryId ? state.categories.find(c => c.id === b.categoryId) : undefined;
                  const metadata = {
                    ...getLoggableDefaultMetadata(b.defaultMetadata, category?.metadataFields),
                    ...(task.source !== 'behavior' ? buildTaskLogMetadata(category?.metadataFields, task) : {}),
                  };
                  return {
                    ...b,
                    lastTimestamp: b.lastTimestamp === null ? taskTimestamp : Math.max(b.lastTimestamp, taskTimestamp),
                    metadata: {
                      ...b.metadata,
                      ...metadata,
                    },
                    logs: [
                      ...b.logs,
                      {
                        id: logIdToAdd,
                        timestamp: logStart,
                        ...(logStart < taskTimestamp ? { endTimestamp: taskTimestamp } : {}),
                        metadata,
                      },
                    ],
                  };
                })
              : task.behaviorId && logIdToRemove
                ? state.behaviors.map(b => {
                    if (b.id !== task.behaviorId) return b;
                    // Only the instant log a plain tick made goes away. A log that spans time (a timer session
                    // or an edited time) is real data, so un-ticking keeps it.
                    const logs = b.logs.filter(
                      log => log.id !== logIdToRemove || (log.endTimestamp != null && log.endTimestamp > log.timestamp),
                    );
                    return {
                      ...b,
                      logs,
                      lastTimestamp: logs.length > 0 ? Math.max(...logs.map(log => getLogEndTimestamp(log))) : null,
                    };
                  })
                : state.behaviors;

          return { tasks, behaviors };
        }),
      removeTask: taskId =>
        set(state => {
          const task = (state.tasks ?? []).find(candidate => candidate.id === taskId);
          if (!task) return state;

          const completionLogIds = new Set(Object.values(task.completionLogIds ?? {}));
          const behaviors =
            completionLogIds.size === 0
              ? state.behaviors
              : state.behaviors.map(behavior => {
                  const logs = behavior.logs.filter(log => !completionLogIds.has(log.id));
                  return logs.length === behavior.logs.length
                    ? behavior
                    : {
                        ...behavior,
                        logs,
                        lastTimestamp: logs.length > 0 ? Math.max(...logs.map(log => getLogEndTimestamp(log))) : null,
                      };
                });

          return {
            // The task before the removed one takes over its next step, so the chain stays whole.
            tasks: resolveChains(
              (state.tasks ?? [])
                .filter(candidate => candidate.id !== taskId)
                .map(candidate =>
                  candidate.nextTaskId === taskId ? { ...candidate, nextTaskId: task.nextTaskId } : candidate,
                ),
            ),
            behaviors,
          };
        }),
      updateLog: (behaviorId, logId, timestamp, metadata, endTimestamp, cues) =>
        set(state => ({
          behaviors: moveMealIngredientLogs(state.behaviors, logId, timestamp).map(b =>
            b.id === behaviorId
              ? {
                  ...b,
                  logs: b.logs.map(log =>
                    log.id === logId
                      ? {
                          ...log,
                          timestamp,
                          endTimestamp,
                          ...(log.source ? { editedAt: Date.now() } : {}),
                          metadata: metadata ?? log.metadata,
                          cues: cues === undefined ? log.cues : cues.length > 0 ? cues : undefined,
                        }
                      : log,
                  ),
                  lastTimestamp: Math.max(
                    ...b.logs.map(log => (log.id === logId ? (endTimestamp ?? timestamp) : getLogEndTimestamp(log))),
                  ),
                }
              : b,
          ),
        })),
      syncStackedLogs: (stackId, excludeLogId, fromTimestamp, timestamp, endTimestamp, cues) =>
        set(state => ({
          behaviors: state.behaviors.map(b => {
            const isSibling = (log: BehaviorEntry['logs'][number]) =>
              log.stackId === stackId && log.id !== excludeLogId && log.timestamp === fromTimestamp;
            if (!b.logs.some(isSibling)) return b;
            const logs = b.logs.map(log =>
              isSibling(log)
                ? {
                    ...log,
                    timestamp,
                    endTimestamp,
                    ...(log.source ? { editedAt: Date.now() } : {}),
                    cues: cues === undefined ? log.cues : cues.length > 0 ? cues : undefined,
                  }
                : log,
            );
            return { ...b, logs, lastTimestamp: Math.max(...logs.map(getLogEndTimestamp)) };
          }),
        })),
      getBehaviorLogs: behaviorId => {
        const behavior = get().behaviors.find(b => b.id === behaviorId);
        return behavior?.logs ?? [];
      },
    }),
    {
      name: 'recupero-behaviors',
      storage: createJSONStorage(() => AsyncStorage),
      version: 10,
      // v0 → v1: rename `xp` field to `xpEnabled` and drop the old key.
      // v1 → v2: backfill `cooldownEnabled` from `cooldownMinutes` (old logs had no opt-in flag).
      // v2 → v3: add persisted tasks.
      // v3 → v4: opt existing behaviors into retrospective money effects.
      // v8 → v10: (v9 skipped behaviours without a category) logs whose note is exactly one task's name get linked to that task (once; old note kept in migratedNote).
      // v7 → v8: behaviors linked to an app or website get Track duration and Track XP.
      // v4 → v5: replace the legacy money opt-in with editable default rates.
      // v5 → v6: give the ingredients of existing meal batches a log each.
      // v6 → v7: every task pays stars now, so open tasks that had 0 stars (linked to a behavior) get 1.
      // Cloud sync can bring in older, unmigrated copies of behaviours (e.g. from a phone not yet updated), and a
      // version-gated migration never sees them. Linking is idempotent and limited to old logs, so it runs after
      // every load and every sync too.
      onRehydrateStorage: () => () => {
        setTimeout(() => {
          const { behaviors, categories, tasks, taskNoteMigration } = useBehaviorStore.getState();
          const result = convertTaskNamedNotes(behaviors, categories, tasks ?? [], Date.now(), TASK_NOTE_CUTOFF);
          if (result.report.converted === 0) return;
          useBehaviorStore.setState({
            behaviors: result.behaviors,
            categories: result.categories,
            taskNoteMigration: {
              ...result.report,
              converted: result.report.converted + (taskNoteMigration?.converted ?? 0),
            },
          });
        }, 0);
      },
      migrate: (persistedState, version) => {
        let state = persistedState as BehaviorStore & { tasks?: TaskEntry[] };
        if (version < 1) {
          state = {
            ...state,
            behaviors: (state.behaviors ?? []).map(b => {
              const { xp: legacyXp, ...rest } = b as BehaviorEntry & { xp?: true };
              return {
                ...rest,
                ...(legacyXp === true ? { xpEnabled: true as const } : {}),
              };
            }),
          };
        }
        if (version < 2) {
          state = {
            ...state,
            behaviors: (state.behaviors ?? []).map(b => ({
              ...b,
              cooldownEnabled: b.cooldownEnabled ?? !!b.cooldownMinutes,
            })),
          };
        }
        if (version < 3) {
          state = {
            ...state,
            tasks: state.tasks ?? [],
          };
        }
        if (version < 4) {
          state = {
            ...state,
            behaviors: (state.behaviors ?? []).map(b => ({
              ...b,
              moneyReward: true as const,
            })),
          };
        }
        if (version < 5) {
          state = {
            ...state,
            behaviors: (state.behaviors ?? []).map(b =>
              b.moneyReward === true
                ? {
                    ...b,
                    moneyReward: { ...DEFAULT_MONEY_REWARD },
                  }
                : b,
            ),
          };
        }
        if (version < 6) {
          let behaviors = state.behaviors ?? [];
          for (const batchBehavior of behaviors.filter(b => b.batch)) {
            behaviors = syncBatchIngredientLogs(behaviors, state.categories ?? [], batchBehavior.id, uuidv4);
          }
          state = { ...state, behaviors };
        }
        if (version < 7) {
          state = {
            ...state,
            tasks: (state.tasks ?? []).map(task =>
              task.stars === 0 && task.completedDates.length === 0 ? { ...task, stars: 1 as const } : task,
            ),
          };
        }
        if (version < 8) {
          state = {
            ...state,
            behaviors: (state.behaviors ?? []).map(b =>
              b.autoTrackApp || b.autoTrackMacApp || b.autoTrackSite
                ? { ...b, xpEnabled: true as const, durationXpEnabled: true as const }
                : b,
            ),
          };
        }
        if (version < 10) {
          const result = convertTaskNamedNotes(
            state.behaviors ?? [],
            state.categories ?? [],
            state.tasks ?? [],
            Date.now(),
            TASK_NOTE_CUTOFF,
          );
          state = {
            ...state,
            behaviors: result.behaviors,
            categories: result.categories,
            taskNoteMigration: {
              ...result.report,
              converted: result.report.converted + (state.taskNoteMigration?.converted ?? 0),
            },
          };
        }
        return state;
      },
    },
  ),
);
