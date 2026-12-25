import AsyncStorage from '@react-native-async-storage/async-storage';
import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { AppState, Linking } from 'react-native';
import { TimerNotification } from '../../modules/timer-notification';
import { useBehaviorStore } from '../store/behavior-store';
import { useLevelUpStore } from '../store/level-up-store';
import { useSettingsStore } from '../store/settings-store';
import { useTimerStore } from '../store/timer-store';
import { useWakeBonusStore } from '../store/wake-bonus-store';
import type { RootStackParamList } from '../types/navigation';
import { navigateWhenReady } from '../utils/navigate-when-ready';
import { syncTimerNotification } from '../utils/timer-live-notification';
import { parseNotificationLink, RANK_UP_NOTIFICATION_KIND } from '../utils/timer-live-plan-utils';

const SYNC_DELAY_MS = 300;
const LAST_LINK_KEY = 'recupero-notification-last-link';

function showRankUp(behaviorId: string, fromXp: number, toXp: number) {
  useLevelUpStore.getState().showPreview({ behaviorId, fromXp, toXp, at: Date.now() });
}

/** Keeps the live timer notification (level bar, rank-up alerts) in step with the timer, and handles its taps. */
export function useTimerNotification(
  ready: boolean,
  navigationRef: NavigationContainerRefWithCurrent<RootStackParamList>,
) {
  const lastResponse = Notifications.useLastNotificationResponse();

  useEffect(() => {
    if (!ready) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const syncSoon = () => {
      clearTimeout(timer);
      timer = setTimeout(() => syncTimerNotification(), SYNC_DELAY_MS);
    };
    syncTimerNotification();
    const unsubscribers = [
      useTimerStore.subscribe(syncSoon),
      useBehaviorStore.subscribe((state, previous) => state.behaviors !== previous.behaviors && syncSoon()),
      useSettingsStore.subscribe((state, previous) => state.dayCutoffHour !== previous.dayCutoffHour && syncSoon()),
      useWakeBonusStore.subscribe(syncSoon),
    ];
    const stopped = TimerNotification?.addListener('onStopped', () => syncTimerNotification());
    // Android may have closed the service, or refused to start it from the background.
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') syncTimerNotification({ force: true });
    });
    return () => {
      clearTimeout(timer);
      for (const unsubscribe of unsubscribers) unsubscribe();
      stopped?.remove();
      subscription.remove();
    };
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    let cancel: (() => void) | undefined;
    const open = (url: string | null) => {
      const link = parseNotificationLink(url);
      if (!link) return;
      if (link.kind === 'rank-up') showRankUp(link.behaviorId, link.fromXp, link.toXp);
      else cancel = navigateWhenReady(navigationRef, () => navigationRef.navigate('Timer'));
    };
    // The link that opened the app is given again after a restart for an update; only follow it once.
    const openInitial = async () => {
      const url = await Linking.getInitialURL();
      if (!parseNotificationLink(url)) return AsyncStorage.removeItem(LAST_LINK_KEY);
      if ((await AsyncStorage.getItem(LAST_LINK_KEY)) === url) return;
      await AsyncStorage.setItem(LAST_LINK_KEY, url ?? '');
      open(url);
    };
    openInitial().catch(error => console.warn('Notification link failed', error));
    const subscription = Linking.addEventListener('url', ({ url }) => open(url));
    return () => {
      cancel?.();
      subscription.remove();
    };
  }, [ready, navigationRef]);

  useEffect(() => {
    if (!ready || !lastResponse) return;
    const { data, title } = lastResponse.notification.request.content;
    if (data?.kind !== RANK_UP_NOTIFICATION_KIND || !title) return;
    const { behaviorId, fromXp, toXp } = data as { behaviorId?: string; fromXp?: number; toXp?: number };
    // Without a behavior the rank up is already waiting in the dialog's queue.
    if (behaviorId && fromXp != null && toXp != null) showRankUp(behaviorId, fromXp, toXp);
  }, [ready, lastResponse]);
}
