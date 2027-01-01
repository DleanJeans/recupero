import type { BehaviorEntry } from '../types/behavior';
import { getAutoTrackStopped, normalizeSiteDomain } from './app-usage-utils';
import { countOverlapsOnce } from './log-overlap-utils';

/** Apps whose website can't be told from their package name. */
const KNOWN_SITES: Record<string, string> = {
  'com.google.android.youtube': 'youtube.com',
  'com.google.android.apps.youtube.music': 'music.youtube.com',
  'com.google.android.gm': 'mail.google.com',
  'com.google.android.apps.maps': 'maps.google.com',
  'com.twitter.android': 'x.com',
  'com.zhiliaoapp.musically': 'tiktok.com',
  'com.ss.android.ugc.trill': 'tiktok.com',
  'com.anthropic.claude': 'claude.ai',
  'com.openai.chatgpt': 'chatgpt.com',
  'com.facebook.orca': 'messenger.com',
  'org.telegram.messenger': 'telegram.org',
};

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * A guess at an app's website for the form's Website tile: a site already known here (seen by the browser extension
 * or tracked by a behavior) named like the app, else one built from its package name ("com.reddit.frontpage" ->
 * "reddit.com"). '' when there's no good guess. The user sees it before saving and can change it.
 */
export function suggestSiteForApp(app: { packageName: string; label: string }, knownDomains: string[] = []): string {
  const known = KNOWN_SITES[app.packageName];
  if (known) return known;
  const name = slug(app.label);
  const seen =
    name &&
    knownDomains.find(domain =>
      domain
        .split('.')
        .slice(0, -1)
        .some(part => slug(part) === name),
    );
  if (seen) return seen;
  const [tld, owner] = app.packageName.toLowerCase().split('.');
  if (!tld || !owner || slug(owner) !== name) return '';
  return normalizeSiteDomain(`${owner}.${tld}`);
}

type Tracked = Pick<BehaviorEntry, 'autoTrackApp' | 'autoTrackSite'>;

export interface OtherTracker {
  behavior: BehaviorEntry;
  app: boolean;
  site: boolean;
  /** False when it also counts something else, which would stop counting if it were brought in. */
  canBringIn: boolean;
}

/** Other live behaviors that already count the app or site picked in the form and not yet saved on this behavior. */
export function findOtherTrackers(
  behaviors: BehaviorEntry[],
  own: ({ id: string } & Tracked) | undefined,
  picked: { packageName?: string; domain?: string },
): OtherTracker[] {
  const packageName = picked.packageName !== own?.autoTrackApp?.packageName ? picked.packageName : undefined;
  const domain = picked.domain !== own?.autoTrackSite?.domain ? picked.domain : undefined;
  if (!packageName && !domain) return [];
  return behaviors.flatMap(behavior => {
    if (behavior.id === own?.id || behavior.archivedAt != null) return [];
    const { autoTrackApp, autoTrackSite } = behavior;
    const app = packageName != null && autoTrackApp?.packageName === packageName;
    const site = domain != null && autoTrackSite?.domain === domain;
    if (!app && !site) return [];
    const canBringIn = (!autoTrackApp || app) && (!autoTrackSite || site);
    return [{ behavior, app, site, canBringIn }];
  });
}

/**
 * After the logs of `from` moved into `to` (mergeBehaviorLogsInto): `to` takes over its tracking with the sync marks,
 * so nothing already logged is logged again and nothing still waiting is skipped, and `from` stops tracking. Moved
 * logs that overlap the ones already there count once.
 */
export function moveTracking(
  behaviors: BehaviorEntry[],
  from: BehaviorEntry,
  toId: string,
  protectedIds: ReadonlySet<string>,
  now: number,
): BehaviorEntry[] {
  const movedIds = new Set(from.logs.map(log => log.id));
  return behaviors.map(b => {
    if (b.id === from.id) {
      return {
        ...b,
        autoTrackApp: undefined,
        autoTrackMacApp: undefined,
        autoTrackSite: undefined,
        autoTrackStopped: getAutoTrackStopped(b.autoTrackStopped, from, {}, now),
      };
    }
    if (b.id !== toId) return b;
    return {
      ...b,
      autoTrackApp: from.autoTrackApp ?? b.autoTrackApp,
      autoTrackMacApp: from.autoTrackMacApp ?? b.autoTrackMacApp,
      autoTrackSite: from.autoTrackSite ?? b.autoTrackSite,
      logs: countOverlapsOnce(b, { protectedIds, movedIds }),
    };
  });
}
