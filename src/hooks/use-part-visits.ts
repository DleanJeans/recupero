import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';
import { useEffect, useRef } from 'react';
import { AppState, Settings } from 'react-native';
import { usePartsStore } from '../store/parts-store';
import { useSettingsStore } from '../store/settings-store';
import type { RootStackParamList } from '../types/navigation';
import { REPRO_OLD } from '../utils/app-ready';
import { syncPartVisits } from '../utils/part-visit-notifications';
import { getPartVisitPlans, getVisitedPartId } from '../utils/part-visit-utils';
import { hasNotificationPermission } from '../utils/reminder-notifications';

const NAVIGATION_RETRY_MS = 250;
const NAVIGATION_MAX_RETRIES = 20;

/** Keeps the "visit it again" reminders in step with the parts, and opens the part when one is tapped. */
export function usePartVisits(ready: boolean, navigationRef: NavigationContainerRefWithCurrent<RootStackParamList>) {
  const handled = useRef(new Set<string>());
  const lastResponse = Notifications.useLastNotificationResponse();

  useEffect(() => {
    if (!ready) return;
    let last = '';
    const sync = async () => {
      const plans = getPartVisitPlans(
        usePartsStore.getState().parts,
        useSettingsStore.getState().hidePrivate,
        Date.now(),
      );
      // Permission counts too: it may be given right after the first visit is planned
      const signature = JSON.stringify([plans, (REPRO_OLD || Settings.get('reproAsk') != null || plans.length > 0) && (await hasNotificationPermission())]);
      if (signature === last) return;
      last = signature;
      await syncPartVisits(plans);
    };
    const run = () => {
      sync().catch(error => console.warn('Part visit reminders failed', error));
    };
    run();
    const unsubscribeParts = usePartsStore.subscribe((state, previous) => {
      if (state.parts !== previous.parts) run();
    });
    const unsubscribeSettings = useSettingsStore.subscribe((state, previous) => {
      if (state.hidePrivate !== previous.hidePrivate) run();
    });
    const appState = AppState.addEventListener('change', state => {
      if (state === 'active') run();
    });
    return () => {
      unsubscribeParts();
      unsubscribeSettings();
      appState.remove();
    };
  }, [ready]);

  useEffect(() => {
    if (!ready || !lastResponse) return;
    const { request, date } = lastResponse.notification;
    const partId = getVisitedPartId(request.content.data);
    const responseId = `${request.identifier}:${date}`;
    if (!partId || handled.current.has(responseId)) return;
    handled.current.add(responseId);

    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const open = () => {
      if (!navigationRef.isReady()) {
        if (attempts++ < NAVIGATION_MAX_RETRIES) timer = setTimeout(open, NAVIGATION_RETRY_MS);
        return;
      }
      navigationRef.navigate('Part', { partId });
    };
    open();
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [ready, lastResponse, navigationRef]);
}
