import type { CueRef } from './cue';
import type { DeadlockMatchDetails } from './deadlock';

export type MetadataFieldCalculation = 'manual' | 'amount' | 'per100';

/** How a field shows on log cards. Undefined means 'text'. */
export type MetadataFieldListDisplay = 'big' | 'bar' | 'text' | 'hidden';

/** What a metadata field holds. Undefined means 'number'. The other types hold the id of a task, behavior or person. */
export type MetadataFieldType = 'number' | 'task' | 'behavior' | 'person';

export interface MetadataField {
  key: string;
  /** Undefined = a number. Link types store the linked item's id (as text) in the log's metadata. */
  type?: MetadataFieldType;
  label: string;
  unit?: string;
  calculation?: MetadataFieldCalculation;
  dailyGoal?: number;
  listDisplay?: MetadataFieldListDisplay;
  /** Fills this number field from other Manual fields, e.g. "{before} - {after}": field keys in braces with
   *  + - * / ( ) and numbers. Only Base and Manual fields use it, and it can still be typed over.
   *  Undefined = always typed. */
  formula?: string;
  /** Uses the unit of the behaviour's Base field (e.g. g for Weight, ml for Volume) instead of `unit`. */
  unitFromBase?: true;
}

/** A muscle group a workout trains. Its last set holds back the tape measurements over it (see muscle-utils). */
export type Muscle =
  | 'chest'
  | 'shoulders'
  | 'back'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'abs'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'calves';

export interface Category {
  id: string;
  name: string;
  emoji: string;
  metadataFields?: MetadataField[];
  /** Dates (YYYY-MM-DD) left out of the 7-day goal averages, e.g. dinners out. Undefined when none. */
  goalSkippedDates?: string[];
  /** Rest timer between sets that behaviours in this category inherit (see `BehaviorEntry.restTimer`). Undefined = off. */
  restTimer?: CategoryRestTimer;
  /** 2-minute timer of its behaviours (see `BehaviorEntry.twoMinute`): `false` = off, undefined = on. */
  twoMinute?: CategoryTwoMinute | false;
  /** "Muscles worked" switched on: the muscles its behaviours train unless they pick their own (see
   *  `BehaviorEntry.muscles`). An empty list = on with no default. Undefined = off. */
  muscles?: Muscle[];
}

/** `countField`: key of the number field filled in when the 2 minutes end. Undefined = pick one (reps first). */
export interface CategoryTwoMinute {
  countField?: string;
}

/** Category default for the rest timer. `alert: 'buzz'` vibrates without sound; undefined = sound + vibration. */
export interface CategoryRestTimer {
  seconds: number;
  alert?: 'buzz';
}

/** A behaviour's own rest timer: `{ seconds }` = own length, `false` = off for this behaviour,
 *  undefined = follow its category's `restTimer`. */
export type BehaviorRestTimer = { seconds: number } | false;

export interface LogEntry {
  id: string;
  timestamp: number;
  /** End of a timed session. Undefined for legacy/instant logs. */
  endTimestamp?: number;
  metadata?: Record<string, string | number>;
  /** Set on logs created by automatic tracking. Undefined for manual logs. */
  source?: LogSource;
  /** Set when the log holds time from more than one source at once (app on the phone, website on a computer): all of
   *  them, `source` included. Undefined = only `source`. */
  sources?: LogSource[];
  /** Set when the user edited this log by hand, so automatic clean-ups leave it alone. */
  editedAt?: number;
  /** Cues (place, mood, body sensation) that led to this log. Undefined when none were picked. */
  cues?: CueRef[];
  /** Shared by logs saved together with habit stacking. Undefined for logs saved on their own. */
  stackId?: string;
  /** Set on logs made for an ingredient when its meal batch was cooked: the id of the batch behaviour. They never
   *  fill needs or add to daily totals, and editing one opens the batch's log instead. */
  batchBehaviorId?: string;
  /** Set (with `batchBehaviorId` = the meal) on logs made for an ingredient when a quick meal was logged: the id of
   *  the meal's log. Deleting or moving that log takes these along. */
  mealLogId?: string;
  /** Set on an existing log (e.g. a purchase) that was picked as an ingredient of a meal batch: the batch's id.
   *  Its calculated values (macros) stop counting towards daily totals, since the batch's portions carry them. */
  usedInBatchId?: string;
  /** Set on a log of a meal batch made from one of its weighed portions (`MealBatch.portions`): the portion's id. */
  batchPortionId?: string;
  /** Set on the cooking-time log of a meal's base behaviour (e.g. Chicken Soup): the id of the batch it made. */
  cookBatchId?: string;
  /** Id of the record this log was imported from (e.g. a Google Health sleep data point), used to dedupe syncs. */
  externalId?: string;
  /** Hero, result, mode and KDA of a Deadlock match, set on logs made from the Deadlock API. */
  deadlock?: DeadlockMatchDetails;
  /** Sleep details from a wearable. Energy refills by `asleepMinutes`, scaled by the deep + REM share. */
  sleep?: LogSleepDetails;
  /** The behaviour's sub-behavior this log counts for (`BehaviorEntry.subBehaviors[].id`). Undefined = untagged. */
  subId?: string;
  /** Seconds rested before this log, measured from the previous log's rest timer. Undefined = no rest timer ran. */
  restSec?: number;
  /** Set on a log of a 2-minute timer that ran its full length (the length in seconds). Only these count for its
   *  best and last scores. Undefined = any other log. */
  sprintSec?: number;
  /** The note this log had before the one-time "note names a task" migration linked it to that task. Kept so it can be undone. */
  migratedNote?: string;
}

/** One ingredient of a cooked batch, as weighed raw when it was cooked. */
export interface MealBatchIngredient {
  behaviorId: string;
  /** Name when cooked, kept so the batch still reads right after the ingredient is renamed or deleted. */
  name: string;
  amount: number;
  /** An existing log of the ingredient (e.g. when it was bought) this ingredient was taken from. */
  logId?: string;
}

/** One weighed portion of a cooked batch. */
export interface MealBatchPortion {
  id: string;
  amount: number;
  /** Crossed off by hand (e.g. it was logged before portions could be). */
  done?: boolean;
}

/** One step of a meal's recipe. */
export interface RecipeStep {
  id: string;
  text: string;
  /** Ingredient behaviour ids used in this step. With exactly one, the step's timer runs on that behaviour. */
  ingredientIds?: string[];
  /** Done at the same time as the step above it, so the two show side by side. */
  meanwhile?: boolean;
}

/** Marks a behaviour as one cooked batch (a pot of food eaten as portions). Its calculated rates come from the
 *  ingredients: total of (ingredient amount x its rate) spread over `cookedAmount`. */
export interface MealBatch {
  ingredients: MealBatchIngredient[];
  /** Weight of all the cooked food (without the pot), in the amount field's unit. */
  cookedAmount: number;
  /** How many portions the batch was planned for. Only used to suggest an amount when logging. */
  plannedPortions?: number;
  cookedAt: number;
  /** Behaviour the meal was cooked as (its timer time is logged there, linked to this batch). */
  baseBehaviorId?: string;
  /** Older free-text recipe steps, one per line. Read through `getRecipeSteps`, which turns them into steps. */
  steps?: string;
  /** The cooked food weighed out as portions. When set, their total is the cooked weight. */
  portions?: MealBatchPortion[];
  /** Recipe steps in order. */
  recipe?: RecipeStep[];
  /** Set when the batch was finished (the behaviour is archived at the same time). */
  finishedAt?: number;
}

export interface MealRecipeIngredient {
  behaviorId: string;
  /** Kept so the meal still reads right after the ingredient is renamed or deleted. */
  name: string;
  amount: number;
}

/** Marks a behaviour as a quick meal: logging it logs the food it is made of, and its macros are their total. */
export interface MealRecipe {
  ingredients: MealRecipeIngredient[];
  /** Cooked as a pot of this many portions (opens Cook a meal). Undefined = eaten whole. */
  portions?: number;
}

export type FoodPlace = 'fridge' | 'freezer' | 'pantry';

/** How much of a food is at home. What is left is `amount` minus every log since `asOf` (see fridge-utils), so eating,
 *  cooking, editing and deleting logs all keep it right without touching the stock. */
export interface FoodStock {
  /** Amount at `asOf`, in the behaviour's amount unit. Unused for cooked batches, which know what is left. */
  amount: number;
  /** Amount when it was last filled up, for the level bar. */
  full: number;
  /** When `amount` was true. */
  asOf: number;
  /** Logs dated in the minute of `asOf` or later that `amount` already accounts for. */
  seenLogIds?: string[];
  place: FoodPlace;
  /** Last day to use it, as a time on that day. */
  useBy?: number;
  /** Days it was given last time, suggested the next time it is bought. */
  shelfDays?: number;
  /** Left out of the days of food (e.g. oil). */
  uncounted?: true;
}

export interface LogSleepDetails {
  asleepMinutes: number;
  awakeMinutes?: number;
  deepMinutes?: number;
  lightMinutes?: number;
  remMinutes?: number;
}

/** 'place': time at a saved place, see `AutoLogPlaces`. 'browser-visit': time on a site counted by the Recupero browser extension on a computer.
 *  'mac-app': time in an app counted by the Recupero Mac app. */
export type LogSource =
  | 'app-usage'
  | 'site-visit'
  | 'browser-visit'
  | 'mac-app'
  | 'google-health'
  | 'deadlock'
  | 'place';

/** What logging a behaviour lines up in Up next (up-next-store). */
export interface QueueNext {
  /** `delayMin` = minutes after the log ends before it is up (0 = right away). */
  items: { behaviorId: string; delayMin: number }[];
  /** Leave out behaviours already logged that day. */
  skipIfDone: boolean;
}

/** Automatic logging of time spent at saved places (geofences, so phone only). */
export interface AutoLogPlaces {
  placeIds: string[];
  /** Shorter visits aren't logged. A logged visit still counts from the moment of arriving. */
  minStayMin: number;
  /** Leaving for less than this doesn't end the visit. */
  gapMin: number;
  /** Ask on leaving instead of logging right away. Undefined = log. */
  ask?: true;
}

/** Automatic logging from Android app usage (screen time). */
export interface AutoTrackApp {
  packageName: string;
  /** App name shown in the form, saved so it survives the app being uninstalled. */
  label: string;
  /** Count only the time the app is playing media (needs Notification access), not time on screen. */
  mediaOnly?: boolean;
  /** Usage that ended at or before this time has already been turned into logs. */
  syncedUntil: number;
}

/** Automatic logging of time in an app on the Mac, counted by the Recupero Mac app (mac/). */
export interface AutoTrackMacApp {
  /** e.g. "com.apple.dt.Xcode" */
  bundleId: string;
  /** App name shown in the form, saved so it shows without the Mac. */
  label: string;
  /** The latest Mac time turned into logs, from any Mac. */
  syncedUntil: number;
  /** Where counting started, before any Mac's time was added. */
  firstSyncedUntil?: number;
  /** Per Mac: its time that ended at or before this has already been turned into logs. */
  macMarks?: Record<string, number>;
}

/** Automatic logging of time spent on a website, in Firefox for Android and with the browser extension. */
export interface AutoTrackSite {
  /** Site such as "youtube.com". Subdomains (m.youtube.com) count too. */
  domain: string;
  /** Firefox (phone) visits that ended at or before this time have already been turned into logs. */
  syncedUntil: number;
  /** Where a browser with no mark of its own yet starts counting its extension's (computer) visits. */
  computerSyncedUntil?: number;
  /** Per browser (browser-id.ts): its extension's visits that ended at or before this time are already logs. One mark
   *  for all would skip visits still waiting in a browser that hands them over later. */
  computerMarks?: Record<string, number>;
}

/** A part of a behaviour that its logs can be tagged with, e.g. "Recupero" under Claude. Each sub with XP on gets
 *  its own level from its tagged logs (using the behaviour's XP settings); the behaviour itself still counts all logs. */
export interface SubBehavior {
  id: string;
  name: string;
  /** Emoji (or any icon value, drawn with AppIcon). */
  icon?: string;
  /** Hex colour for chips, tags and the overlay. Undefined = picked from the palette by position. */
  color?: string;
  /** Off = time only (e.g. "Others"): no level, rank or decay of its own. */
  xp: boolean;
}

export type BehaviorType = 'undesirable' | 'neutral' | 'desirable';

export interface MoneyRewardRates {
  perLog: number;
  perMinute: number;
}

export type StarMoneyMultipliers = [number, number, number];

export interface BehaviorEntry {
  id: string;
  name: string;
  type: BehaviorType;
  icon?:
    | string
    | {
        uri: string;
      };
  categoryId?: string;
  /** Group name shared by variants of one thing, e.g. "Omachi" for each Omachi flavour. Members keep their own
   *  logs and XP; the log screen shows the others as chips and the group shows the total. Undefined = no group. */
  group?: string;
  private?: boolean;
  /** When the behaviour was archived. Archived behaviours are hidden from lists, pickers and suggestions
   *  but keep their logs, XP and money. Undefined = not archived. */
  archivedAt?: number;
  lastTimestamp: number | null;
  metadata: Record<string, string | number>;
  defaultMetadata?: Record<string, number>;
  metadataAmountFieldKey?: string;
  /** Amount the calculated ("per") rates in `defaultMetadata` are given for, e.g. 30 for nutrition facts per 30 g
   *  portion. Undefined = 100 (per 100 g). */
  metadataRateBasis?: number;
  metadataQuantityUnit?: string;
  /** Formula fields this behaviour last logged by typing the value instead of using the formula (remembered
   *  Manual mode). Undefined = never chosen, which opens in Manual; an empty list = Formula for every field. */
  metadataTypedFormulaKeys?: string[];
  /** Set on behaviours made by "Cook a batch". Undefined for ordinary behaviours. */
  batch?: MealBatch;
  /** Set on quick meals made of other food behaviours. Undefined for ordinary behaviours. */
  meal?: MealRecipe;
  /** How much of this food is at home, and where. Undefined = never put in the fridge. */
  stock?: FoodStock;
  logs: LogEntry[];
  /** Ids of journal day logs the user deleted, so they aren't made again. Undefined = none. */
  skippedLogIds?: string[];
  cooldownMinutes: number;
  cooldownType?: 'rest' | 'limit';
  cooldownUnit?: 'minutes' | 'hours' | 'days' | 'weeks';
  /** Whether the user has opted into a cooldown. `undefined` for v1 logs;
   *  treat as `!!cooldownMinutes` for backward compat. */
  cooldownEnabled?: boolean;
  /** Notify when the cooldown ends. Undefined = on for a rest, off for a limit. */
  cooldownNotify?: boolean;
  /** Opt-in star rating (1-3 stars). Undefined = feature off.
   *  A `null` slot means that tier is skipped (e.g. `[1, null, 5]` = jump
   *  from 1★ to 3★; `[1, 3, null]` = only 1★ and 2★).
   *  When all three slots are null, saving clears `starThresholds`
   *  and the feature is treated as off. */
  starThresholds?: [number, number | null, number | null];
  /** Period over which `starThresholds` are evaluated. Defaults to `'day'`
   *  for v1 stored data that predates this field. Ignored when
   *  `starThresholds` is undefined. */
  starPeriod?: StarPeriod;
  /** Money multipliers for logs that earn the 1st, 2nd, or 3rd star. */
  starMoneyMultipliers?: StarMoneyMultipliers;
  /** Opt-in XP calculation (level, XP bar). Sub-feature `xpDecay` is gated on this.
   *  Undefined = feature off. */
  xpEnabled?: true;
  /** Opt-in duration-based XP. Undefined = flat XP per log. */
  durationXpEnabled?: true;
  /** Flat XP per log (e.g. 5): logs earn this instead of 1 XP per minute, while duration is still tracked.
   *  Undefined = XP follows duration. */
  flatLogXp?: number;
  /** Leave this behaviour out of the wake-up XP bonus. Undefined = it gets the bonus. */
  wakeBonusOff?: true;
  /** Hide the level bar in the timer notification. Undefined = shown. */
  timerLevelBarOff?: true;
  /** No alert when a rank is reached while Recupero is closed. Undefined = alert. */
  rankUpNotifyOff?: true;
  /** Hide the lifetime Total XP bar. Undefined = show total XP when XP bars are visible. */
  hideTotalXp?: true;
  /** Opt-in money effects. Desirable logs earn, undesirable logs lose, and neutral logs do nothing. */
  moneyReward?: number | MoneyRewardRates | true;
  /** Opt-in XP decay. For days/weeks/months, lose 1 log for each completed period
   *  with fewer than `every` logs. For hours, lose 1 log every `every` elapsed hours.
   *  Undefined = feature off. Ignored at runtime when `xpEnabled` is off. */
  /** `every` = min logs per period (or hours between decays for 'hours'); `periodLength` = how many `unit`s one period lasts (default 1, ignored for hours). */
  /** `countBy: 'duration'` (days/weeks/months only): a period fails when its logged time is under `every` hours,
   *  instead of fewer than `every` logs. */
  xpDecay?: {
    every: number;
    unit: XpDecayUnit;
    periodLength?: number;
    countBy?: 'duration';
    /** After a full period of days without a log, lose another day every `thenEvery` `thenUnit`s until the next log.
     *  Undefined = once per period. Ignored for 'hours' and `countBy: 'duration'`. */
    thenEvery?: number;
    thenUnit?: 'days' | 'weeks';
  };
  /** Opt-in automatic logging of time spent in an Android app. Undefined = feature off. */
  autoTrackApp?: AutoTrackApp;
  /** Opt-in automatic logging of time spent in a Mac app. Undefined = feature off. */
  autoTrackMacApp?: AutoTrackMacApp;
  /** Opt-in automatic logging of time spent on a website in Firefox. Undefined = feature off. */
  autoTrackSite?: AutoTrackSite;
  /** When auto-tracking of an app or site was turned off (key: getAutoTrackKey), so turning it on again starts
   *  there instead of bringing back usage logs deleted before. */
  autoTrackStopped?: Record<string, number>;
  /** Sub-behaviors its logs can be tagged with (e.g. Recupero / Lyricsionary / Others under Claude). Undefined = none. */
  subBehaviors?: SubBehavior[];
  /** Behaviours lined up in Up next after this one is logged. Undefined = none. */
  queueNext?: QueueNext;
  /** Logs time spent at any of these saved places, from arriving to leaving. Undefined = feature off. */
  autoLogPlaces?: AutoLogPlaces;
  /** Rest timer after each log. Undefined = use the category's rest timer (see `BehaviorRestTimer`). */
  restTimer?: BehaviorRestTimer;
  /** 2-minute timer: on or off for this behaviour. Undefined = on, unless the behaviour is undesirable or its
   *  category turns it off. */
  twoMinute?: boolean;
  /** Muscles each log trains: own list, `false` = none, undefined = its category's `muscles`. */
  muscles?: Muscle[] | false;
  /** Set only on the Routines card that stands for a whole group, so its XP is the members' sum. Never saved. */
  groupMembers?: BehaviorEntry[];
}

export type XpDecayUnit = 'hours' | 'days' | 'weeks' | 'months';

/** Period used to evaluate `BehaviorEntry.starThresholds`. */
export type StarPeriod = 'day' | 'week' | 'month';
