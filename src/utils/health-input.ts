import type { BehaviorEntry, Category } from '../types/behavior';
import type { SavedPlace } from '../types/cue';
import type { HealthBarSettings, HealthSunStretch } from '../types/health-bar';
import type { NeedCheckIn, NeedConfig, NeedId } from '../types/need';
import type { TidyMark, TidySpot } from '../types/tidiness';
import type { CopingUrge } from '../types/urge';
import { getAdenosineSleeps } from './adenosine-utils';
import { getHealthWorkouts, getNeedHealthTarget, getTargetBars } from './health-bar-utils';
import type { HealthInput, HealthNeedTrack } from './health-replay';
import { type HomeStay, withHomeStays } from './home-stay-utils';
import type { NeedRatePoint } from './need-history-utils';
import { getNeedPausedRanges } from './need-pause-utils';
import {
  DEFAULT_NEED_CONFIGS,
  getNeedEvents,
  getNeedMetadataSource,
  NEED_IDS,
  type RunningTimerSpan,
  withTimerLogs,
} from './need-utils';
import { addStayGapRanges, backdateOngoingOutside, getPlaceStays } from './sunlight-timeline-utils';
import {
  getPastIndoorPlaces,
  getPausedRanges,
  getSunlightDays,
  getSunlightPresence,
  getSunReferencePoint,
  type SunlightHistory,
  subtractSunlightRanges,
} from './sunlight-utils';
import { getSpotEvents } from './tidiness-utils';
import { mergeSleeps } from './wake-bonus-utils';

const MS_PER_DAY = 24 * 3_600_000;
const MAX_SUN_DAYS = 400;

type SunlightSource = Omit<SunlightHistory, 'luxCalibrations' | 'eyeLevelFactors' | 'deletedManualStarts'> & {
  enabled: boolean;
  trackingSince: number;
  outdoorPlaceIds: string[];
  exitExtraM: number;
  enterDwellMin: number;
  pause?: Parameters<typeof getPausedRanges>[1];
};

/** Every stretch outside in daylight that is still saved, oldest first. Same rules as the Sunlight screen. */
export function getHealthSunlight(
  sun: SunlightSource,
  places: SavedPlace[],
  removedPlaces: SavedPlace[],
  now: number,
  dayCutoffHour: number,
): HealthSunStretch[] {
  if (!sun.enabled) return [];
  const { events, samples, trail, manualSessions } = sun;
  const indoor = getPastIndoorPlaces(places, removedPlaces, sun.outdoorPlaceIds, sun.exitExtraM);
  const stays = getPlaceStays(events, samples, indoor, sun.trackingSince, now, sun.enterDwellMin);
  const presence = backdateOngoingOutside(
    getSunlightPresence(events, samples, indoor, sun.trackingSince, now, trail, sun.enterDwellMin),
    stays,
    now,
  );
  const ranges = subtractSunlightRanges(addStayGapRanges(presence.ranges, stays, trail), [
    ...sun.deletedRanges,
    ...getPausedRanges(sun.pauses, sun.pause),
  ]);
  const first = Math.min(now, ...ranges.map(range => range.start), ...manualSessions.map(session => session.start));
  const count = Math.min(MAX_SUN_DAYS, Math.ceil((now - first) / MS_PER_DAY) + 1);
  const point = getSunReferencePoint(samples, places);
  return getSunlightDays(ranges, point, undefined, now, count, manualSessions, dayCutoffHour)
    .flatMap(day => day.stretches.map(({ start, end }) => ({ start, end, day: day.dayStart })))
    .sort((a, b) => a.start - b.start);
}

export interface HealthSource {
  settings: Pick<HealthBarSettings, 'needTargets' | 'rates'>;
  behaviors: BehaviorEntry[];
  categories: Category[];
  needs: Record<NeedId, NeedConfig>;
  checkIns: NeedCheckIn[];
  rateHistory: Record<NeedId, NeedRatePoint[]>;
  spots: TidySpot[];
  marks: TidyMark[];
  urges: readonly Pick<CopingUrge, 'behaviorId'>[];
  /** Running timers refill needs as they run, like on the need bars. */
  timers: RunningTimerSpan[];
  azmByDay: Record<string, number>;
  sunlight: HealthSunStretch[];
  /** Time at people's homes, which fills Social. */
  homeStays?: readonly HomeStay[];
  targetSleepHours: number;
  hidePrivate: boolean;
  todayStart: number;
}

function getNeedTracks(source: HealthSource): HealthNeedTrack[] {
  const {
    behaviors,
    categories,
    checkIns,
    marks,
    needs,
    rateHistory,
    settings,
    spots,
    timers,
    homeStays = [],
  } = source;
  const logged = withTimerLogs(behaviors, timers);
  const tracks: HealthNeedTrack[] = [];
  for (const id of NEED_IDS) {
    const config = needs[id];
    const bars = getTargetBars(getNeedHealthTarget(settings.needTargets, id));
    if (!config?.enabled || bars.length === 0) continue;
    const { cravingLine, nudgeLine } = config;
    const base = { id, bars, cravingLine, nudgeLine, paused: getNeedPausedRanges(config) };
    if (id === 'tidiness' && spots.length > 0) {
      tracks.push({
        ...base,
        spots: spots.map(spot => ({
          weight: spot.weight,
          emptyHours: spot.emptyHours,
          events: getSpotEvents(spot, marks, behaviors).reverse(),
        })),
      });
      continue;
    }
    const metadata = getNeedMetadataSource(id, config, categories);
    const rates = rateHistory[id] ?? [];
    const logs = getNeedEvents(id, config, logged, checkIns, metadata, Number.NEGATIVE_INFINITY);
    tracks.push({
      ...base,
      events: withHomeStays(id, config, logs, homeStays, Number.NEGATIVE_INFINITY),
      rates,
      defaultEmptyHours: rates.length > 0 ? DEFAULT_NEED_CONFIGS[id].emptyHours : config.emptyHours,
      currentEmptyHours: config.emptyHours,
    });
  }
  return tracks;
}

/** Everything the health replay reads, from the app's own data: all of it, not only the last month. */
export function buildHealthInput(source: HealthSource): HealthInput {
  const { behaviors, categories, hidePrivate, needs, urges } = source;
  const urgeIds = new Set(urges.map(urge => urge.behaviorId));
  return {
    rates: source.settings.rates,
    needs: getNeedTracks(source),
    // Time asleep where a wearable knows it, like the wake-up bonus.
    sleeps: mergeSleeps(getAdenosineSleeps(behaviors, needs.energy, Number.NEGATIVE_INFINITY, true)),
    targetSleepHours: source.targetSleepHours,
    workouts: getHealthWorkouts(behaviors, categories, hidePrivate),
    azmByDay: source.azmByDay,
    sunlight: source.sunlight,
    giveIns: behaviors
      .filter(behavior => urgeIds.has(behavior.id))
      .flatMap(behavior =>
        behavior.logs.map(log => ({
          ts: log.timestamp,
          name: hidePrivate && behavior.private ? 'Private' : behavior.name,
        })),
      ),
    todayStart: source.todayStart,
  };
}
