import type { BehaviorType } from './behavior';
import type { CueRef } from './cue';
import type { HealthBarId } from './health-bar';
import type { NeedId } from './need';

/** Tabs of the Settings screen. */
export type SettingsTab = 'general' | 'xp' | 'tracking' | 'app';

export type RootStackParamList = {
  Home: undefined;
  Timer: undefined;
  Tasks: undefined;
  Day: undefined;
  BehaviorLog: {
    behaviorId: string;
    /** Initial view mode. Defaults to 'details' (log list). */
    initialMode?: 'log' | 'details';
    logId?: string;
    initialTimestamp?: number;
    initialNotes?: string;
    /** Task the log is for; fills the category's Task field instead of the notes. */
    initialTaskId?: string;
    /** Sub-behavior picked on the Timer screen; preselects the log's "For" row. */
    initialSubId?: string;
    timerStartTimestamp?: number;
    timerEndTimestamp?: number;
    /** Cues to pre-select on a new log, e.g. the mood that suggested this behaviour. */
    initialCues?: CueRef[];
    /** Opened from a log saved for later: prefill from it; logging (or saving again) replaces it. */
    pendingLogId?: string;
    /** Opened from a checklist row: the new log joins today's checklist run and ticks this item. */
    checklistItem?: { checklistId: string; itemId: string };
    /** Opened from a meal's portion: the amount is prefilled and the new log is marked as that portion. */
    batchPortion?: { portionId: string; amount: number };
  };
  BehaviorForm: {
    behaviorId?: string;
    defaultCategoryId?: string;
    defaultXpEnabled?: boolean;
    defaultDurationXpEnabled?: boolean;
    selectedCategoryId?: string;
    /** Prefill for a new behaviour, e.g. the search text when nothing matched. */
    defaultName?: string;
    defaultType?: BehaviorType;
    /** Prefill for a new behaviour that auto-tracks this website (from the browser extension's Track button). */
    defaultSiteDomain?: string;
  };
  CategoryForm: {
    categoryId?: string;
    selectOnSave?: boolean;
  };
  /** A day's journal page. Without a date, today's. */
  Guided: undefined;
  GuidedRoutine: { routineId: string };
  GuidedRoutineForm: { routineId?: string; template?: 'quick-nap' } | undefined;
  Journal: { date?: string } | undefined;
  Shop: undefined;
  MoneyLog: undefined;
  /** Without a tab, the one open last. */
  Settings: { tab?: SettingsTab } | undefined;
  PatchNotes: undefined;
  /** "While you were away": what cooled down, dropped or decayed since the last open. */
  AwayReport: undefined;
  /** Every need's level, with the health bars, cardio, sunlight and adenosine. */
  Needs: undefined;
  /** The Social need and who to get in touch with. */
  Social: undefined;
  /** One person you keep in touch with. Without a personId, adds a new one. */
  Person:
    | {
        personId?: string;
        /** Adds someone for this chat name, and matches it to them. */
        chatName?: string;
        /** Picture a new person starts with. */
        photo?: string;
        /** Adds someone in the place of this dashed person on the family tree. */
        missingId?: string;
        /** Opens on their Ties tab. */
        tab?: 'ties';
      }
    | undefined;
  /** A picture shared from another app: pick whose it is. */
  SharedPhoto: { uri: string };
  /** Which apps Recupero reads chat and project names in (REC-102). */
  ChatsProjects: undefined;
  /** The names it read, and what each is matched to. */
  Names: { kind?: 'chat' | 'project' } | undefined;
  /** Who was detected in which chat app. */
  DetectedNames: undefined;
  /** Today's time by project and by person. */
  NamesTime: undefined;
  NeedsHistory: undefined;
  NeedsSettings: { needId?: NeedId } | undefined;
  /** One need (Hunger, Thirst...): refills, check-ins, history. */
  Need: { needId: NeedId };
  /** Outdoor sunlight time: status, today's route, week, settings. */
  Sunlight: undefined;
  Adenosine: undefined;
  /** Mind and Body health: now, last week or month, and what moved it today. */
  Health: { bar?: HealthBarId } | undefined;
  HealthBarsSettings: undefined;
  /** Body: weigh-ins, weight trend and tape measurements. */
  Measurements: undefined;
  /** One body measurement's chart and entries. */
  Measurement: { measurementId: string };
  /** Widgets the user picks and arranges, on one or more dashboards. */
  Dashboard: undefined;
  /** Supplies and things at home, soonest to run out first. */
  Inventory: undefined;
  /** One inventory item. `restock` opens its restock sheet right away, e.g. from its Buy task. */
  InventoryItem: { itemId: string; restock?: boolean };
  /** Tidiness by room and spot, with a floor plan. */
  Tidiness: undefined;
  Cues: undefined;
  ScreenUse: undefined;
  Reminders: undefined;
  CueForm: { cueId?: string } | undefined;
  CueActivity: undefined;
  /** Behaviour logs tagged with one cue (saved place, mood or body sensation), grouped by day. */
  CueLogs: { cueRef: CueRef };
  SavedPlaces: undefined;
  LocationEdit: { placeId?: string } | undefined;
  CheckIn: undefined;
  Mood: undefined;
  BodyLog: undefined;
  Cravings: undefined;
  /** Urge-surfing timer for a craving. Resumes cravingId, or an unfinished craving for the behaviour, or starts one. */
  RideItOut: { behaviorId: string; cravingId?: string };
  /** One coping urge: its level, check-ins, Ride it out, and how fast it builds. */
  Urge: { behaviorId: string };
  /** Create (no checklistId) or edit a checklist. behaviorIds prefills a new one from select mode on Routines. */
  ChecklistForm: { checklistId?: string; behaviorIds?: string[] };
  ChecklistRun: { checklistId: string };
  /** Cook a batch (no behaviorId) or edit one. */
  MealBatchForm: { behaviorId?: string } | undefined;
  /** Food at home against the daily goals, and quick meals made from it. */
  Fridge: undefined;
  /** Create (no behaviorId) or open a quick meal: change its ingredients, save or log it. */
  MealForm: { behaviorId?: string } | undefined;
  /** "I'm someone who …" bars, filled by logs. */
  Identity: undefined;
  /** One identity's bar with every vote for it. */
  IdentityVotes: { identityId: string };
  /** Create (no identityId) or edit an identity. */
  IdentityForm: { identityId?: string } | undefined;
  /**
   * The map of the person's parts (Internal Family Systems). `partId` is open beside the map where there is room;
   * `isNew` when it was just met.
   */
  Parts: { partId?: string; isNew?: boolean } | undefined;
  /** What one part said, and when it showed up. */
  Part: { partId: string };
  /** The guided questions, for a meeting in the parts store. */
  PartMeet: { draftId: string };
  /** "Who's here right now?" */
  PartCheckIn: undefined;
  PartForm: { partId: string };
  /** Time per project (sub-behavior name) over every behavior that has it. */
  ProjectTime: undefined;
  /** One project's time and logs. Without a project: the time that has none. */
  ProjectTimeDetail: { project?: string } | undefined;
  /** Skill-tree projects list. */
  Projects: undefined;
  ProjectTree: { projectId: string };
  /** Create (no projectId) or edit a project. */
  ProjectForm: { projectId?: string } | undefined;
  /** Create (no nodeId) or edit a node. parentId prefills "Needed first" for a new node. */
  ProjectNodeForm: { projectId: string; nodeId?: string; parentId?: string };
};
