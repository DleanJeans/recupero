import { useEffect, useMemo } from 'react';
import { AppState } from 'react-native';
import { AppUsage } from '../../modules/app-usage';
import { useBehaviorStore } from '../store/behavior-store';
import { useNameTrackingStore } from '../store/name-tracking-store';
import { syncNameTimes } from '../utils/name-tracking-sync';
import { buildNameTrackingConfig } from '../utils/name-tracking-utils';

/**
 * Tells the phone's reader which apps to read names in and which sub-behavior each project means, and turns what it
 * read into chat time whenever the app comes to the front.
 */
export function useNameTracking(enabled: boolean) {
  const apps = useNameTrackingStore(state => state.apps);
  const links = useNameTrackingStore(state => state.links);
  const ignored = useNameTrackingStore(state => state.ignored);
  const countAsContact = useNameTrackingStore(state => state.countAsContact);
  const behaviors = useBehaviorStore(state => state.behaviors);
  const json = useMemo(
    () =>
      enabled ? JSON.stringify(buildNameTrackingConfig(apps, behaviors, [...links, ...ignored], countAsContact)) : '',
    [enabled, apps, behaviors, links, ignored, countAsContact],
  );

  useEffect(() => {
    if (!json) return;
    try {
      AppUsage?.setNameTracking?.(json);
    } catch (error) {
      console.warn('Name tracking setup failed', error);
    }
  }, [json]);

  useEffect(() => {
    if (!enabled) return;
    const sync = () => syncNameTimes().catch(error => console.warn('Name time sync failed', error));
    sync();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') sync();
    });
    return () => subscription.remove();
  }, [enabled]);
}
