import type { BehaviorEntry } from '../types/behavior';
import type { NeedConfig, NeedId, NeedMetadataSource } from '../types/need';
import { iconText } from './icon-utils';
import { getActiveNeedPause } from './need-pause-utils';
import { getBehaviorRefill, getDecayPerHour, getSourceForBehavior, NEED_INFO } from './need-utils';
import type { OverlaySub } from './sub-behavior-utils';
import { buildOverlaySubs, getDefaultSubId, hasSubBehaviors } from './sub-behavior-utils';

/** The need an app fills, as the native app-open watcher needs it to draw the ring without Recupero running. */
export interface NeedAppOverlayNeed {
  emoji: string;
  label: string;
  /** Level (0-100) at `at`. */
  level: number;
  at: number;
  /** Percentage points lost per hour while not filling. */
  decayPerHour: number;
  /** Minutes of use that take the need from 0 to 100; missing when the app does not fill it by duration. */
  fullMinutes?: number;
}

/** One app whose foreground time helps a need: opening it shows the timer overlay by itself. */
export interface NeedAppOverlayWatch {
  packageName: string;
  name: string;
  icon?: string;
  /** Missing for an app shown only because its behaviour has sub-behaviors. */
  need?: NeedAppOverlayNeed;
  /** Sub chips on the overlay (apps whose behaviour has sub-behaviors). */
  subs?: OverlaySub[];
  /** The sub to start on when the overlay has none saved for the app yet. */
  activeSubId?: string;
  /** Deep link the leave toast opens (the behaviour's screen in Recupero). */
  link?: string;
}

/**
 * Adds every app-tracked behaviour with sub-behaviors to the watches (or adds its subs to the app's need watch),
 * so opening the app shows the overlay with its sub chips even when it fills no need.
 */
export function addSubBehaviorWatches(
  watches: NeedAppOverlayWatch[],
  behaviors: BehaviorEntry[],
  levelOf: (view: BehaviorEntry) => { text: string; inLevel: number; forLevel: number } | undefined,
  linkFor: (behaviorId: string) => string,
  imageOf?: (icon: string) => string | undefined,
): NeedAppOverlayWatch[] {
  const byPackage = new Map(watches.map(watch => [watch.packageName, watch]));
  for (const behavior of behaviors) {
    const app = behavior.autoTrackApp;
    if (!app || behavior.archivedAt != null || !hasSubBehaviors(behavior)) continue;
    const existing = byPackage.get(app.packageName);
    byPackage.set(app.packageName, {
      packageName: app.packageName,
      name: behavior.name,
      icon: iconText(behavior.icon) || undefined,
      ...existing,
      subs: buildOverlaySubs(behavior, levelOf, imageOf),
      activeSubId: getDefaultSubId(behavior),
      link: linkFor(behavior.id),
    });
  }
  return [...byPackage.values()];
}

interface NeedLike {
  id: NeedId;
  config: NeedConfig;
  source?: NeedMetadataSource;
  level?: number;
}

/**
 * Apps (behaviors that track an app) that refill an enabled need. When several needs share an app the
 * lowest one is shown, since that is the one the app helps most right now.
 */
export function getNeedAppOverlayWatches(
  needs: NeedLike[],
  behaviors: BehaviorEntry[],
  now: number,
): NeedAppOverlayWatch[] {
  const byPackage = new Map<string, NeedAppOverlayWatch>();
  for (const need of needs) {
    if (need.level == null || !need.config.enabled) continue;
    for (const behavior of behaviors) {
      const app = behavior.autoTrackApp;
      if (!app || behavior.archivedAt != null) continue;
      const refill = getBehaviorRefill(need.config, behavior, getSourceForBehavior(need.source, behavior));
      if (!refill) continue;
      const existing = byPackage.get(app.packageName);
      if (existing?.need && existing.need.level <= need.level) continue;
      const info = NEED_INFO[need.id];
      byPackage.set(app.packageName, {
        packageName: app.packageName,
        name: behavior.name,
        icon: iconText(behavior.icon) || undefined,
        need: {
          emoji: info.emoji,
          label: info.label,
          level: need.level,
          at: now,
          // A paused need stands still, however long Recupero stays closed.
          decayPerHour: getActiveNeedPause(need.config, now) ? 0 : getDecayPerHour(need.config),
          ...(refill.mode === 'duration' && refill.fullMinutes > 0 ? { fullMinutes: refill.fullMinutes } : {}),
        },
      });
    }
  }
  return [...byPackage.values()];
}
