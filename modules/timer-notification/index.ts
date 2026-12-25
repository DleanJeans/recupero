import { requireOptionalNativeModule } from 'expo';

interface TimerNotificationNativeModule {
  /** Shows the running timer from a JSON TimerLivePlan. False when Android only allowed a still notification. */
  start(json: string): boolean;
  stop(): void;
  /** JSON { behaviorId, startedAt, stoppedAt } of a timer stopped from the notification; null once taken. */
  takeStopped(): string | null;
  /** JSON { title, body, icon?, fromXp, toXp, levels } for a rank reached by a log. */
  showRankUp(json: string): void;
  addListener(event: 'onStopped', listener: () => void): { remove: () => void };
}

/** Android-only. `null` on iOS, web, and builds made before this module existed (OTA onto an older APK). */
export const TimerNotification = requireOptionalNativeModule<TimerNotificationNativeModule>('TimerNotification');
