import { useState } from 'react';
import { useBehaviorStore } from '../store/behavior-store';
import { useBrowserExtensionStore } from '../store/browser-extension-store';
import { useSettingsStore } from '../store/settings-store';
import type { BehaviorEntry } from '../types/behavior';
import { getAutoTrackApp, getAutoTrackSite, getAutoTrackStopped, normalizeSiteDomain } from '../utils/app-usage-utils';
import { findOtherTrackers, suggestSiteForApp } from '../utils/auto-track-utils';
import { getAutoTrackMacApp } from '../utils/mac-usage-utils';

export interface PickedMacApp {
  bundleId: string;
  label: string;
}

export interface PickedApp {
  packageName: string;
  label: string;
}

/** Behaviour form state for "Auto-track": one app, and the platforms its time is counted on. */
export function useAutoTrackForm(behavior: BehaviorEntry | undefined, defaultSiteDomain?: string) {
  const behaviors = useBehaviorStore(s => s.behaviors);
  const seenSites = useBrowserExtensionStore(s => s.sites);
  const startDomain = behavior ? '' : (defaultSiteDomain ?? '');
  const [enabled, setEnabled] = useState(
    () =>
      behavior?.autoTrackApp != null ||
      behavior?.autoTrackMacApp != null ||
      behavior?.autoTrackSite != null ||
      startDomain !== '',
  );
  const [app, setApp] = useState<PickedApp | undefined>(() => behavior?.autoTrackApp);
  const [appOn, setAppOn] = useState(() => behavior?.autoTrackApp != null);
  const [siteOn, setSiteOn] = useState(() => behavior?.autoTrackSite != null || startDomain !== '');
  const [domain, setDomain] = useState(() => behavior?.autoTrackSite?.domain ?? startDomain);
  const [macApp, setMacApp] = useState<PickedMacApp | undefined>(() => behavior?.autoTrackMacApp);
  /** Answers to "already counts this": behavior id -> bring its logs here (true) or keep it separate (false). */
  const [answers, setAnswers] = useState<Record<string, boolean>>({});

  const countedApp = enabled && appOn ? app : undefined;
  const countedDomain = enabled && siteOn ? normalizeSiteDomain(domain) : '';
  const invalid = enabled && siteOn && !countedDomain;
  const others = findOtherTrackers(behaviors, behavior, {
    packageName: countedApp?.packageName,
    domain: countedDomain || undefined,
  });

  const reset = (saved: BehaviorEntry) => {
    setEnabled(saved.autoTrackApp != null || saved.autoTrackMacApp != null || saved.autoTrackSite != null);
    setMacApp(saved.autoTrackMacApp);
    setApp(saved.autoTrackApp);
    setAppOn(saved.autoTrackApp != null);
    setSiteOn(saved.autoTrackSite != null);
    setDomain(saved.autoTrackSite?.domain ?? '');
    setAnswers({});
  };

  const pickApp = (picked: PickedApp) => {
    // The website filled in for the last app goes with it; one typed by hand stays
    if (app && domain && domain === suggestSite(app)) setDomain(suggestSite(picked));
    setApp(picked);
    setAppOn(true);
  };

  const suggestSite = (forApp: PickedApp | undefined) =>
    forApp
      ? suggestSiteForApp(forApp, [
          ...behaviors.flatMap(b => (b.autoTrackSite && b.archivedAt == null ? [b.autoTrackSite.domain] : [])),
          ...(seenSites ?? []).map(site => site.domain),
        ])
      : '';

  const toggleSite = () => {
    if (!siteOn && !domain.trim()) setDomain(suggestSite(app));
    setSiteOn(!siteOn);
  };

  /** What to save. An app or site that stays the same keeps its sync marks. */
  const getValues = () => {
    const cutoff = useSettingsStore.getState().dayCutoffHour;
    const now = Date.now();
    const stopped = behavior?.autoTrackStopped;
    const autoTrackApp = getAutoTrackApp(countedApp, behavior?.autoTrackApp, cutoff, now, stopped);
    const autoTrackMacApp = getAutoTrackMacApp(enabled ? macApp : undefined, behavior?.autoTrackMacApp, cutoff, now);
    const autoTrackSite = getAutoTrackSite(countedDomain || undefined, behavior?.autoTrackSite, cutoff, now, stopped);
    return {
      autoTrackApp,
      autoTrackMacApp,
      autoTrackSite,
      autoTrackStopped: behavior
        ? getAutoTrackStopped(stopped, behavior, { autoTrackApp, autoTrackSite }, now)
        : undefined,
    };
  };

  return {
    enabled,
    toggleEnabled: () => setEnabled(!enabled),
    app,
    appOn,
    toggleApp: () => setAppOn(!appOn),
    pickApp,
    macApp,
    setMacApp,
    siteOn,
    toggleSite,
    domain,
    setDomain,
    invalid,
    others,
    answers,
    answer: (behaviorId: string, bringIn: boolean) => setAnswers({ ...answers, [behaviorId]: bringIn }),
    /** Behaviors to move into this one on save. */
    bringInIds: others.filter(other => other.canBringIn && answers[other.behavior.id]).map(o => o.behavior.id),
    changed:
      countedApp?.packageName !== behavior?.autoTrackApp?.packageName ||
      (enabled ? macApp?.bundleId : undefined) !== behavior?.autoTrackMacApp?.bundleId ||
      (countedDomain || undefined) !== behavior?.autoTrackSite?.domain,
    getValues,
    reset,
  };
}

export type AutoTrackForm = ReturnType<typeof useAutoTrackForm>;
