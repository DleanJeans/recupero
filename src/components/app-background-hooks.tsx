import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useAppTimerAutoStop } from '../hooks/use-app-timer-auto-stop';
import { useAppUsageSync } from '../hooks/use-app-usage-sync';
import { useAwayReport } from '../hooks/use-away-report';
import { useBrowserExtension } from '../hooks/use-browser-extension';
import { useChatAutoLog } from '../hooks/use-chat-auto-log';
import { useCheckInNudges } from '../hooks/use-checkin-nudges';
import { useCooldownAlerts } from '../hooks/use-cooldown-alerts';
import { useCravingAutoEnd } from '../hooks/use-craving-auto-end';
import { useDeadlockAccountSync } from '../hooks/use-deadlock-account-sync';
import { useDeadlockSync } from '../hooks/use-deadlock-sync';
import { useGoogleHealthSync } from '../hooks/use-google-health-sync';
import { useGuidedRunResults } from '../hooks/use-guided-run-results';
import { useIdentityFillWatch } from '../hooks/use-identity-fill-watch';
import { useIncomingFiles } from '../hooks/use-incoming-files';
import { useInventoryBuyTasks } from '../hooks/use-inventory-buy-tasks';
import { useLevelUpWatch } from '../hooks/use-level-up-watch';
import { useMacUsage } from '../hooks/use-mac-usage';
import { useNameTracking } from '../hooks/use-name-tracking';
import { useNeedAppOverlayWatches } from '../hooks/use-need-app-overlay-watches';
import { useNeedNudges } from '../hooks/use-need-nudges';
import { usePartVisits } from '../hooks/use-part-visits';
import { usePlaceVisits } from '../hooks/use-place-visits';
import { useProjectUnlocks } from '../hooks/use-project-unlocks';
import { useReminderEngine } from '../hooks/use-reminder-engine';
import { useRestTimer } from '../hooks/use-rest-timer';
import { useSprintTimer } from '../hooks/use-sprint-timer';
import { useSunlightDailyTotals } from '../hooks/use-sunlight-daily-totals';
import { useSunlightTracking } from '../hooks/use-sunlight-tracking';
import { useTimerNotification } from '../hooks/use-timer-notification';
import { useTimerOverlay } from '../hooks/use-timer-overlay';
import { useUpNextQueue } from '../hooks/use-up-next-queue';
import { useWebEscapeBack } from '../hooks/use-web-escape-back';
import type { RootStackParamList } from '../types/navigation';
import { deleteChatPicsCache } from '../utils/photos';

interface Props {
  storesReady: boolean;
  navigationRef: NavigationContainerRefWithCurrent<RootStackParamList>;
}

/**
 * The app's background work (syncs, overlays, nudges, watches). Kept in a component of its own that draws nothing,
 * so the stores and clocks these hooks read redraw only this, not the whole app around the screens.
 */
export function AppBackgroundHooks({ storesReady, navigationRef }: Props) {
  // What only the phone can do (app usage, overlays, location, Google Health, Deadlock, chat logs) stays
  // off on the web: it would log the same things twice once the phone's logs sync in
  const phoneReady = storesReady && Platform.OS !== 'web';
  useAppUsageSync(phoneReady);
  useTimerOverlay(phoneReady);
  useNeedAppOverlayWatches(phoneReady);
  useAppTimerAutoStop(phoneReady);
  useGuidedRunResults(phoneReady, navigationRef);
  useGoogleHealthSync(phoneReady);
  useDeadlockAccountSync(storesReady);
  useDeadlockSync(phoneReady);
  useWebEscapeBack(navigationRef);
  useReminderEngine(storesReady, navigationRef);
  useUpNextQueue(storesReady);
  usePlaceVisits(phoneReady);
  useNeedNudges(storesReady, navigationRef);
  useBrowserExtension(storesReady, navigationRef);
  useMacUsage(storesReady);
  useChatAutoLog(phoneReady);
  useNameTracking(phoneReady);
  useCheckInNudges(storesReady, navigationRef);
  usePartVisits(phoneReady, navigationRef);
  useCooldownAlerts(phoneReady, navigationRef);
  useTimerNotification(phoneReady, navigationRef);
  useSunlightTracking(phoneReady);
  useSunlightDailyTotals(phoneReady);
  useIncomingFiles(phoneReady, navigationRef);
  useEffect(() => {
    if (phoneReady) deleteChatPicsCache();
  }, [phoneReady]);
  useProjectUnlocks(storesReady);
  useInventoryBuyTasks(storesReady);
  useAwayReport(storesReady);
  useLevelUpWatch(storesReady);
  useIdentityFillWatch(storesReady);
  useCravingAutoEnd(storesReady);
  useRestTimer(storesReady);
  useSprintTimer(storesReady, navigationRef);
  return null;
}
