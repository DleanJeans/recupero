import type { SiteSession } from '../types/app-usage';
import type { BehaviorEntry } from '../types/behavior';
import { normalizeSiteDomain } from './app-usage-utils';
import { getDayStartTimestamp, toDateString } from './date-utils';

/** `source` of messages between the web app and the browser extension's bridge (extension/src/app-bridge.js) */
export const EXTENSION_SOURCE = 'recupero-extension';
export const APP_SOURCE = 'recupero-app';

/** Where the web deploy puts the extension zips (.github/workflows/web.yml) */
export const EXTENSION_DOWNLOADS = {
  chrome: '/extension/recupero-chrome.zip',
  firefox: '/extension/recupero-firefox.zip',
} as const;

/** The sites the extension should hand visits for: every live behavior's auto-tracked website. */
export function getExtensionTrackedSites(
  behaviors: Pick<BehaviorEntry, 'name' | 'archivedAt' | 'autoTrackSite'>[],
): { domain: string; name: string }[] {
  const seen = new Set<string>();
  const sites: { domain: string; name: string }[] = [];
  for (const b of behaviors) {
    const domain = b.autoTrackSite?.domain;
    if (!domain || b.archivedAt != null || seen.has(domain)) continue;
    seen.add(domain);
    sites.push({ domain, name: b.name });
  }
  return sites;
}

/** Visits from an extension message, keeping only well-formed ones (the page can't trust what it's sent). */
export function parseExtensionVisits(value: unknown, now: number): SiteSession[] {
  if (!Array.isArray(value)) return [];
  const visits: SiteSession[] = [];
  for (const item of value) {
    if (typeof item !== 'object' || item === null) continue;
    const { host, start, end } = item as Record<string, unknown>;
    if (typeof host !== 'string' || typeof start !== 'number' || typeof end !== 'number') continue;
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end > now + 60_000) continue;
    const clean = normalizeSiteDomain(host);
    if (clean) visits.push({ host: clean, start, end });
  }
  return visits;
}

/** A tracked site the extension never synced counts computer visits from the start of today. */
export function getBrowserFallbackStart(now: number, dayCutoffHour: number): number {
  return getDayStartTimestamp(toDateString(new Date(now), dayCutoffHour), dayCutoffHour);
}
