import PostHog from 'posthog-react-native';
import { Platform } from 'react-native';
import { analyticsConfig, isAutomatedBrowser, setAnalyticsSink } from './analytics';
import { onCloudUser } from './cloud-auth';

let started = false;

/**
 * Starts PostHog once and plugs it into analytics.ts, when the build has EXPO_PUBLIC_POSTHOG_KEY. Signed in to
 * cloud sync, events are tied to the account id so the phone and the web count as one person. Automated browsers
 * send nothing.
 */
export function startAnalytics(): void {
  if (started) return;
  started = true;
  const config = analyticsConfig();
  if (!config || isAutomatedBrowser(globalThis.navigator)) return;
  try {
    const posthog = new PostHog(config.key, { host: config.host, captureAppLifecycleEvents: true });
    const platform = Platform.OS;
    setAnalyticsSink({
      capture: (event, props) => posthog.capture(event, { ...props, platform }),
      screen: name => {
        posthog.screen(name, { platform }).catch(() => {});
      },
    });
    onCloudUser(user => {
      if (user) posthog.identify(user.uid);
    });
  } catch {
    setAnalyticsSink(null);
  }
}
