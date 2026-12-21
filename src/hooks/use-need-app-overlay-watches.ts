import Constants from 'expo-constants';
import { useEffect, useMemo } from 'react';
import { AppUsage } from '../../modules/app-usage';
import { useBehaviorStore } from '../store/behavior-store';
import { useSettingsStore } from '../store/settings-store';
import { getCachedIconUri } from '../utils/icon-image-cache';
import { getIconImageUrl, parseIcon } from '../utils/icon-utils';
import { addSubBehaviorWatches, getNeedAppOverlayWatches } from '../utils/need-app-overlay-utils';
import { getRank } from '../utils/rank-utils';
import { getEffectiveXp, getLevelXp, getRankLevel, xpRequiredForLevel } from '../utils/xp-utils';
import { useNeedLevels } from './use-need-levels';

/** The app's own URL scheme (the preview build has its own), for links the overlay opens. */
function appScheme(): string {
  const scheme = Constants.expoConfig?.scheme;
  return (Array.isArray(scheme) ? scheme[0] : scheme) || 'exp+recupero';
}

/**
 * Tells the native app watcher which apps show the timer overlay when opened (even with Recupero closed): apps that
 * help a need, and apps whose behaviour has sub-behaviors (their chips pick where the time goes). Needs Usage Access
 * to log the time and "Display over other apps" to draw; without them, or on an older build, nothing happens.
 */
export function useNeedAppOverlayWatches(enabled: boolean) {
  const behaviors = useBehaviorStore(s => s.behaviors);
  const dayCutoffHour = useSettingsStore(s => s.dayCutoffHour);
  const { needs, now } = useNeedLevels(enabled);
  const json = useMemo(() => {
    // Off (web, or before the stores load): skip working out XP for every behavior
    if (!enabled) return '[]';
    const watches = addSubBehaviorWatches(
      getNeedAppOverlayWatches(needs, behaviors, now),
      behaviors,
      view => {
        const xp = getEffectiveXp(view, now, dayCutoffHour);
        const level = getRankLevel(xp);
        return { text: getRank(level), inLevel: getLevelXp(xp), forLevel: xpRequiredForLevel(level) };
      },
      id => `${appScheme()}://behavior-log/${id}`,
      icon => {
        const url = getIconImageUrl(parseIcon(icon));
        const uri = url ? getCachedIconUri(url) : null;
        return uri ? uri.replace(/^file:\/\//, '') : undefined;
      },
    );
    return JSON.stringify(watches);
  }, [enabled, needs, behaviors, now, dayCutoffHour]);

  useEffect(() => {
    if (!enabled || !AppUsage?.setNeedAppOverlayWatches) return;
    try {
      AppUsage.setNeedAppOverlayWatches(json);
    } catch (error) {
      console.warn('Need app overlay sync failed', error);
    }
  }, [enabled, json]);
}
