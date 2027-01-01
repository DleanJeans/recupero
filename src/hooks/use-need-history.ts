import { useMemo } from 'react';
import { useBehaviorStore } from '../store/behavior-store';
import { useNeedsStore } from '../store/needs-store';
import type { NeedConfig, NeedId } from '../types/need';
import { withHomeStays } from '../utils/home-stay-utils';
import { getEmptyHoursAt, type NeedLevelPoint, replayNeedLevels } from '../utils/need-history-utils';
import { getNeedPausedRanges } from '../utils/need-pause-utils';
import {
  DEFAULT_NEED_CONFIGS,
  getNeedEvents,
  getNeedLookbackStart,
  getNeedMetadataSource,
  type NeedEvent,
} from '../utils/need-utils';
import { useHomeStays } from './use-home-stays';

export interface NeedHistory {
  id: NeedId;
  config: NeedConfig;
  points: NeedLevelPoint[];
  /** Refills and check-ins inside the range. Time at someone's home only shows as the line rising. */
  events: NeedEvent[];
}

/** Replayed levels of the given needs between `from` and `to`, using the rate each had at the time. */
export function useNeedHistory(needIds: readonly NeedId[], from: number, to: number, stepMs: number): NeedHistory[] {
  const behaviors = useBehaviorStore(state => state.behaviors);
  const categories = useBehaviorStore(state => state.categories);
  const configs = useNeedsStore(state => state.needs);
  const checkIns = useNeedsStore(state => state.checkIns);
  const rateHistory = useNeedsStore(state => state.rateHistory);
  const homeStays = useHomeStays(to);

  return useMemo(
    () =>
      needIds.map(id => {
        const config = configs[id];
        const source = getNeedMetadataSource(id, config, categories);
        const since = getNeedLookbackStart(config, from);
        const logs = getNeedEvents(id, config, behaviors, checkIns, source, since);
        const all = withHomeStays(id, config, logs, homeStays, since);
        const history = rateHistory[id] ?? [];
        const fallback = history.length ? DEFAULT_NEED_CONFIGS[id].emptyHours : config.emptyHours;
        const paused = getNeedPausedRanges(config);
        const points = replayNeedLevels(all, ts => getEmptyHoursAt(history, fallback, ts), from, to, stepMs, paused);
        return { id, config, points, events: logs.filter(event => event.ts >= from && event.ts <= to) };
      }),
    [behaviors, categories, checkIns, configs, from, homeStays, needIds, rateHistory, stepMs, to],
  );
}
