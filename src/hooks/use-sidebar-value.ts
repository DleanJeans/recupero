import { useMemo } from 'react';
import { useAdenosineStore } from '../store/adenosine-store';
import { useBehaviorStore } from '../store/behavior-store';
import { useCuesStore } from '../store/cues-store';
import { useJournalStore } from '../store/journal-store';
import { useMeasurementsStore } from '../store/measurements-store';
import { usePeopleStore } from '../store/people-store';
import { useProjectsStore } from '../store/projects-store';
import { useSettingsStore } from '../store/settings-store';
import { useShopStore } from '../store/shop-store';
import { useTimerStore } from '../store/timer-store';
import { formatAdenosineHours, getAdenosineTone } from '../utils/adenosine-utils';
import { formatCheckInAgo } from '../utils/checkin-utils';
import { Colors } from '../utils/colors';
import { getCurrentMood, getMoodOption } from '../utils/cue-utils';
import { toDateString } from '../utils/date-utils';
import { formatHealthPoints } from '../utils/health-text-utils';
import { formatVotes } from '../utils/identity-utils';
import { formatJournalProgress, getJournalPage } from '../utils/journal-utils';
import { formatMeasuredAgo } from '../utils/measurement-utils';
import { formatVnd, getMoneyBalance } from '../utils/money-utils';
import { getNeedLevelTone, type NeedLevelTone } from '../utils/need-utils';
import { DEFAULT_PROJECT_TIME, getTodayProjectMs } from '../utils/project-time-utils';
import { splitProjects } from '../utils/project-utils';
import { getSidebarTimer } from '../utils/sidebar-value-utils';
import { getSocialSummary } from '../utils/social-utils';
import { formatStopwatchDuration } from '../utils/stopwatch-utils';
import { getUncompletedTaskCountForDate } from '../utils/task-utils';
import { formatHours } from '../utils/time-utils';
import { getUrgeTone } from '../utils/urge-utils';
import { useAdenosine } from './use-adenosine';
import { useCopingUrges } from './use-coping-urges';
import { useCustomCueOptions } from './use-custom-cue-options';
import { useHealthBars } from './use-health-bars';
import { useIdentityVotes } from './use-identity-votes';
import { useLowStockCount } from './use-inventory-stock';
import { useMinuteTick } from './use-minute-tick';
import { useNeedLevels } from './use-need-levels';
import { useNewApk } from './use-new-apk';
import { useSunlight } from './use-sunlight';
import { useTick } from './use-tick';
import { useTidiness } from './use-tidiness';

/** What a screen's sidebar entry shows about it right now. */
export interface SidebarValue {
  text?: string;
  /** Colour of `text`; grey when unset. */
  color?: string;
  /** Red count on the icon. */
  badge?: number;
  /** Yellow dot on the icon. */
  dot?: boolean;
  /** Red dot on the icon: a newer APK is out. Shows with live values off too. */
  redDot?: boolean;
  /** Takes the place of the name under a phone rail icon, which turns green. */
  railText?: string;
}

const TONE_COLORS: Record<NeedLevelTone, string | undefined> = {
  good: undefined,
  low: Colors.type.neutral,
  craving: Colors.type.undesirable,
};

const useNothing = (): SidebarValue | undefined => undefined;

function useToday(): string {
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  return toDateString(new Date(), dayCutoffHour);
}

/** The current mood, on Cues and on Mood. */
function useCuesValue(): SidebarValue | undefined {
  const mood = getCurrentMood(useCuesStore(state => state.moodLogs));
  const { moods } = useCustomCueOptions();
  return mood && { text: getMoodOption(mood.mood, moods).label };
}

function useCravingsValue(): SidebarValue | undefined {
  const tones = useCopingUrges().items.map(({ state, urge }) => getUrgeTone(state.level, urge.line));
  const past = tones.filter(tone => tone === 'past').length;
  if (past > 0) return { text: `${past} high`, color: Colors.type.undesirable };
  const near = tones.filter(tone => tone === 'near').length;
  return near > 0 ? { text: `${near} building`, color: Colors.type.neutral } : undefined;
}

function useRoutinesValue(): SidebarValue | undefined {
  const behaviors = useBehaviorStore(state => state.behaviors);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const today = useToday();
  const logged = useMemo(
    () =>
      behaviors.filter(
        behavior =>
          behavior.lastTimestamp != null && toDateString(new Date(behavior.lastTimestamp), dayCutoffHour) === today,
      ).length,
    [behaviors, dayCutoffHour, today],
  );
  return { text: `${logged} today` };
}

function useCheckInValue(): SidebarValue | undefined {
  const mood = useCuesStore(state => getCurrentMood(state.moodLogs)?.ts);
  const body = useCuesStore(state => state.bodyLogs.reduce((latest, log) => Math.max(latest, log.ts), 0));
  const last = Math.max(mood ?? 0, body);
  return last > 0 ? { text: formatCheckInAgo(last) } : undefined;
}

function useRemindersValue(): SidebarValue | undefined {
  const on = useCuesStore(state => state.cues.filter(cue => cue.enabled).length);
  return { text: `${on} on` };
}

function usePlacesValue(): SidebarValue | undefined {
  const count = useCuesStore(state => state.places.length);
  return { text: `${count} saved` };
}

function useTasksValue(): SidebarValue | undefined {
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const tasks = useBehaviorStore(state => state.tasks);
  const behaviors = useBehaviorStore(state => state.behaviors);
  const today = useToday();
  const count = useMemo(
    () =>
      getUncompletedTaskCountForDate(
        tasks,
        today,
        dayCutoffHour,
        new Map(behaviors.map(behavior => [behavior.id, behavior])),
      ),
    [tasks, behaviors, today, dayCutoffHour],
  );
  return count > 0 ? { text: `${count} left`, badge: count } : { text: 'All done' };
}

function useJournalValue(): SidebarValue | undefined {
  const today = useToday();
  const words = useJournalStore(state => getJournalPage(state.pages, today)?.words ?? 0);
  const goal = useJournalStore(state => state.goal);
  return { text: formatJournalProgress(words, goal), dot: words === 0 };
}

function useTimerValue(): SidebarValue | undefined {
  const current = useTimerStore();
  const timer = getSidebarTimer(current);
  const now = useTick(timer?.startedAt != null);
  if (!timer) return undefined;
  if (timer.startedAt == null) return { text: 'Paused', color: Colors.type.neutral };
  const elapsed = formatStopwatchDuration(now - timer.startedAt);
  return { text: elapsed, color: Colors.type.desirable, railText: elapsed };
}

function useProjectsValue(): SidebarValue | undefined {
  const count = useProjectsStore(state => splitProjects(state.projects).active.length);
  return count > 0 ? { text: `${count} active` } : undefined;
}

/** Today's total on the Project time screen. */
function useProjectTimeValue(): SidebarValue | undefined {
  const now = useMinuteTick();
  const behaviors = useBehaviorStore(state => state.behaviors);
  const settings = useSettingsStore(state => state.projectTime) ?? DEFAULT_PROJECT_TIME;
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const ms = useMemo(
    () => getTodayProjectMs(behaviors, settings, now, dayCutoffHour),
    [behaviors, settings, now, dayCutoffHour],
  );
  return ms == null ? undefined : { text: `${formatHours(ms)} today` };
}

function useIdentityValue(): SidebarValue | undefined {
  const identities = useIdentityVotes();
  if (identities.length === 0) return undefined;
  return { text: formatVotes(identities.reduce((sum, { stats }) => sum + stats.today, 0)) };
}

function useShopValue(): SidebarValue | undefined {
  const enabled = useSettingsStore(state => state.moneyRewardsEnabled);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const behaviors = useBehaviorStore(state => state.behaviors);
  const tasks = useBehaviorStore(state => state.tasks);
  const purchases = useShopStore(state => state.purchases);
  const balance = useMemo(
    () => (enabled ? getMoneyBalance(behaviors, purchases, tasks, dayCutoffHour) : 0),
    [enabled, behaviors, purchases, tasks, dayCutoffHour],
  );
  return { text: enabled ? formatVnd(balance) : 'Rewards off' };
}

function useNeedsValue(): SidebarValue | undefined {
  const known = useNeedLevels().needs.flatMap(need =>
    need.level == null || need.pause ? [] : [need.level < need.config.cravingLine],
  );
  if (known.length === 0) return undefined;
  const low = known.filter(Boolean).length;
  return low > 0 ? { text: `${low} low`, color: Colors.type.undesirable } : { text: 'All fine' };
}

function useSocialValue(): SidebarValue | undefined {
  const people = usePeopleStore(state => state.people);
  const contacts = usePeopleStore(state => state.contacts);
  const { needs, now } = useNeedLevels();
  const social = needs.find(need => need.id === 'social');
  const { reachOut } = getSocialSummary(people, contacts, now);
  if (reachOut.length > 0) return { text: `${reachOut.length} to reach out`, color: Colors.type.neutral };
  if (social?.level == null || social.pause) return undefined;
  return {
    text: `${Math.round(social.level)}%`,
    color: TONE_COLORS[getNeedLevelTone(social.level, social.config.cravingLine)],
  };
}

function useBodyValue(): SidebarValue | undefined {
  const last = useMeasurementsStore(state => state.entries.reduce((latest, entry) => Math.max(latest, entry.ts), 0));
  return last > 0 ? { text: formatMeasuredAgo(last, Date.now()) } : undefined;
}

function useHealthValue(): SidebarValue | undefined {
  const health = useHealthBars()?.health;
  return health && { text: formatHealthPoints(health) };
}

function useSunlightValue(): SidebarValue | undefined {
  const { enabled, today, goalMinutes } = useSunlight();
  return enabled ? { text: `${Math.round(today.minutes)}/${goalMinutes}m` } : undefined;
}

function useTidinessValue(): SidebarValue | undefined {
  const { level } = useTidiness().overall;
  return level == null ? undefined : { text: `${Math.round(level)}%` };
}

function useInventoryValue(): SidebarValue | undefined {
  const low = useLowStockCount();
  return low > 0 ? { text: `${low} low`, color: Colors.type.neutral, badge: low } : undefined;
}

function useAdenosineValue(): SidebarValue | undefined {
  const { hours } = useAdenosine();
  const maxHours = useAdenosineStore(state => state.maxHours);
  if (hours == null) return undefined;
  return { text: formatAdenosineHours(hours), color: TONE_COLORS[getAdenosineTone(hours, maxHours)] };
}

/** By screen id. Screens without a value here just show their name. */
function useSettingsValue(): SidebarValue | undefined {
  return useNewApk() ? { redDot: true } : undefined;
}

const VALUE_HOOKS: Record<string, () => SidebarValue | undefined> = {
  settings: useSettingsValue,
  cues: useCuesValue,
  mood: useCuesValue,
  cravings: useCravingsValue,
  routines: useRoutinesValue,
  checkin: useCheckInValue,
  'reminders-screen': useRemindersValue,
  'places-map': usePlacesValue,
  tasks: useTasksValue,
  journal: useJournalValue,
  timer: useTimerValue,
  projects: useProjectsValue,
  'project-time': useProjectTimeValue,
  identity: useIdentityValue,
  shop: useShopValue,
  needs: useNeedsValue,
  social: useSocialValue,
  body: useBodyValue,
  health: useHealthValue,
  sunlight: useSunlightValue,
  tidiness: useTidinessValue,
  inventory: useInventoryValue,
  adenosine: useAdenosineValue,
};

/**
 * Live value of one sidebar entry. Each screen has its own hook, so an entry only listens to what it shows. A
 * component must keep the same `id` and `live` for as long as it is mounted: put both in its `key`.
 */
export function useSidebarValue(id: string, live: boolean): SidebarValue | undefined {
  // The task count and the new APK dot are there with live values off too
  const useValue = live || id === 'tasks' || id === 'settings' ? (VALUE_HOOKS[id] ?? useNothing) : useNothing;
  const value = useValue();
  return live || !value ? value : { badge: value.badge, redDot: value.redDot };
}
