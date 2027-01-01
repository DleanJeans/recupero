import * as Notifications from 'expo-notifications';
import { Platform, Vibration } from 'react-native';
import { setupReminderNotifications } from './reminder-notifications';

export const SPRINT_NOTIFICATION_KIND = 'two-minute-timer';
const ID_PREFIX = 'two-minute-timer:';
const CHANNEL_ID = 'two-minute-timer';
const VIBRATION_PATTERN = [0, 400, 200, 400, 200, 600];

/** Schedules the "Time's up" push, so the end is heard even when Recupero is closed. */
export async function scheduleSprintNotification(behaviorId: string, name: string, endsAt: number): Promise<void> {
  await setupReminderNotifications();
  if (process.env.EXPO_OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: '2-minute timer',
      description: 'When the 2 minutes are up',
      importance: Notifications.AndroidImportance.HIGH,
      enableVibrate: true,
      vibrationPattern: VIBRATION_PATTERN,
    });
  }
  if (endsAt <= Date.now()) return;
  await Notifications.scheduleNotificationAsync({
    identifier: `${ID_PREFIX}${behaviorId}`,
    content: {
      title: `Time's up · ${name}`,
      body: 'Tap to log your score',
      sound: 'default',
      data: { kind: SPRINT_NOTIFICATION_KIND, behaviorId },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(endsAt),
      channelId: CHANNEL_ID,
    },
  });
}

export async function cancelSprintNotification(behaviorId: string): Promise<void> {
  const identifier = `${ID_PREFIX}${behaviorId}`;
  await Notifications.cancelScheduledNotificationAsync(identifier).catch(() => {});
  await Notifications.dismissNotificationAsync(identifier).catch(() => {});
}

let audio: AudioContext | undefined;
let title: string | undefined;

/** Browsers only play sound after a click, so this runs on the button that starts the timer. */
export function unlockSprintSound(): void {
  if (Platform.OS !== 'web' || typeof AudioContext === 'undefined') return;
  audio ??= new AudioContext();
  audio.resume().catch(() => {});
}

function beep(context: AudioContext) {
  for (const offset of [0, 0.3, 0.6]) {
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.frequency.value = 880;
    volume.gain.value = 0.25;
    tone.connect(volume).connect(context.destination);
    tone.start(context.currentTime + offset);
    tone.stop(context.currentTime + offset + 0.18);
  }
}

/** The in-app end alert: a buzz on the phone; on the web (no notifications) a beep and the tab title. */
export function alertSprintDone(): void {
  if (Platform.OS !== 'web') {
    Vibration.vibrate(VIBRATION_PATTERN);
    return;
  }
  if (audio) beep(audio);
  if (typeof document === 'undefined' || title != null) return;
  title = document.title;
  document.title = "Time's up";
  // The title goes back once the tab is looked at again (or after a few seconds if it already is)
  const restore = () => {
    if (title == null) return;
    document.title = title;
    title = undefined;
    window.removeEventListener('focus', restore);
  };
  window.addEventListener('focus', restore);
  setTimeout(restore, 15_000);
}
