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

/** A site the extension saw in the last week, with the time spent there. */
export interface ExtensionSite {
  domain: string;
  ms: number;
}

/** Sites from an extension message (older extensions send none), cleaned and merged by domain, longest first. */
export function parseExtensionSites(value: unknown): ExtensionSite[] {
  if (!Array.isArray(value)) return [];
  const byDomain = new Map<string, number>();
  for (const item of value) {
    if (typeof item !== 'object' || item === null) continue;
    const { host, ms } = item as Record<string, unknown>;
    if (typeof host !== 'string' || typeof ms !== 'number' || !Number.isFinite(ms)) continue;
    const domain = normalizeSiteDomain(host);
    if (domain) byDomain.set(domain, (byDomain.get(domain) ?? 0) + ms);
  }
  return [...byDomain].map(([domain, ms]) => ({ domain, ms })).sort((a, b) => b.ms - a.ms);
}

/** Where the web app lives: time in it isn't something to track. */
const APP_DOMAIN = 'recupero.expo.app';

/**
 * Picker options: sites matching what is typed, minus an exact match already typed and Recupero itself (`ownHost`).
 * A full address matches too ("https://www.youtube.com/watch" finds youtube.com).
 */
export function filterExtensionSites(sites: ExtensionSite[], typed: string, ownHost = ''): ExtensionSite[] {
  const q = typed
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, '')
    .split(/[/?#]/)[0]
    .replace(/^www\./, '');
  const exact = typed.trim().toLowerCase();
  return sites.filter(
    s => s.domain !== exact && s.domain !== APP_DOMAIN && s.domain !== ownHost && s.domain.includes(q),
  );
}

/** Oldest extension version that sends the sites it saw (extension/version.json) */
export const MIN_EXTENSION_VERSION = '0.2.0';

/** Whether an extension that answered with `version` is older than the app expects. Null: no extension. */
export function isExtensionOutdated(version: string | null): boolean {
  if (version == null) return false;
  const parts = (v: string) => v.split('.').map(n => Number.parseInt(n, 10) || 0);
  const a = parts(version);
  const b = parts(MIN_EXTENSION_VERSION);
  for (let i = 0; i < 3; i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) < (b[i] ?? 0);
  }
  return false;
}
