import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useBehaviorStore } from '../store/behavior-store';
import { useBrowserExtensionStore } from '../store/browser-extension-store';
import { useSettingsStore } from '../store/settings-store';
import type { RootStackParamList } from '../types/navigation';
import { normalizeSiteDomain } from '../utils/app-usage-utils';
import {
  APP_SOURCE,
  EXTENSION_SOURCE,
  getBrowserFallbackStart,
  getExtensionTrackedSites,
  parseExtensionSites,
  parseExtensionVisits,
} from '../utils/browser-extension-utils';
import { getBrowserId } from '../utils/browser-id';

/** How often an open Recupero tab asks the extension for new visits */
const POLL_MS = 3 * 60_000;

/**
 * Web only: talks to the Recupero browser extension (extension/src/app-bridge.js). Tells it which sites are
 * tracked, turns the visits it sends back into logs, and opens a new behavior for a site its popup asked to track.
 */
export function useBrowserExtension(
  storesReady: boolean,
  navigationRef: NavigationContainerRefWithCurrent<RootStackParamList>,
) {
  useEffect(() => {
    if (Platform.OS !== 'web' || !storesReady || typeof window === 'undefined') return;
    const post = (message: Record<string, unknown>) =>
      window.postMessage({ source: APP_SOURCE, ...message }, window.location.origin);
    let lastKey = '';
    let trackRetry: ReturnType<typeof setTimeout> | undefined;
    // The popup's request can arrive before the screens are up (Recupero just opened): wait for them.
    const openTrack = (domain: string) => {
      clearTimeout(trackRetry);
      if (!navigationRef.isReady()) {
        trackRetry = setTimeout(() => openTrack(domain), 200);
        return;
      }
      navigationRef.navigate('BehaviorForm', {
        defaultSiteDomain: domain,
        defaultXpEnabled: true,
        defaultDurationXpEnabled: true,
      });
    };
    const sayReady = () => {
      const tracked = getExtensionTrackedSites(useBehaviorStore.getState().behaviors);
      lastKey = tracked.map(t => t.domain).join(',');
      post({ type: 'ready', tracked, dayCutoffHour: useSettingsStore.getState().dayCutoffHour });
    };

    const onMessage = (event: MessageEvent) => {
      if (event.source !== window || event.data?.source !== EXTENSION_SOURCE) return;
      const { type } = event.data;
      if (type === 'hello') sayReady();
      if (type === 'visits') {
        const now = Date.now();
        const until = typeof event.data.until === 'number' ? Math.min(event.data.until, now) : now;
        const visits = parseExtensionVisits(event.data.visits, now);
        const cutoff = useSettingsStore.getState().dayCutoffHour;
        useBehaviorStore
          .getState()
          .applyBrowserSiteSessions(visits, until, getBrowserFallbackStart(now, cutoff), getBrowserId());
        const version = typeof event.data.version === 'string' ? event.data.version : 'unknown';
        useBrowserExtensionStore
          .getState()
          .setSynced(version, now, Array.isArray(event.data.sites) ? parseExtensionSites(event.data.sites) : undefined);
        post({ type: 'synced', until });
      }
      if (type === 'track') {
        const domain = normalizeSiteDomain(String(event.data.domain ?? ''));
        if (domain) openTrack(domain);
      }
    };

    window.addEventListener('message', onMessage);
    sayReady();
    const timer = setInterval(sayReady, POLL_MS);
    const onFocus = () => sayReady();
    window.addEventListener('focus', onFocus);
    // A site newly tracked (or untracked) here gets its visits right away
    const unsubscribe = useBehaviorStore.subscribe(state => {
      const key = getExtensionTrackedSites(state.behaviors)
        .map(t => t.domain)
        .join(',');
      if (key !== lastKey) sayReady();
    });
    return () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('focus', onFocus);
      clearInterval(timer);
      clearTimeout(trackRetry);
      unsubscribe();
    };
  }, [storesReady, navigationRef]);
}
