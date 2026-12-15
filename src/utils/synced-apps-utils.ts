/**
 * The web can't read installed apps, so cloud sync carries the phone's launcher list (name, icon file uri and a copy
 * of the icon as a data: URI) for the icon picker's Apps tab. One record per app (the store's `apps` list splits by id).
 */

/** The phone skips icon copies bigger than this (base64 characters), to keep the cloud and the browser's storage small. */
export const MAX_APP_ICON_CHARS = 60_000;

export interface SyncedApp {
  /** Package name */
  id: string;
  label: string;
  /** The phone's file:// uri for the icon, which is what an icon saved from the web must hold */
  iconUri: string;
  /** data:image/png;base64,... */
  icon: string;
}

export interface LauncherApp {
  packageName: string;
  label: string;
}

/** Apps to read icons for: ones not synced yet, or whose name changed. */
export function appsNeedingIcons(launchable: LauncherApp[], known: SyncedApp[]): LauncherApp[] {
  const byId = new Map(known.map(app => [app.id, app]));
  return launchable.filter(app => byId.get(app.packageName)?.label !== app.label);
}

/** The synced list after a phone scan: only installed apps, with new copies added, sorted by name. */
export function mergeSyncedApps(launchable: LauncherApp[], known: SyncedApp[], fresh: SyncedApp[]): SyncedApp[] {
  const byId = new Map(known.map(app => [app.id, app]));
  for (const app of fresh) byId.set(app.id, app);
  const installed = new Set(launchable.map(app => app.packageName));
  return [...byId.values()].filter(app => installed.has(app.id)).sort((a, b) => a.label.localeCompare(b.label));
}

/** Apps whose name or package matches the search. */
export function filterSyncedApps(apps: SyncedApp[], query: string): SyncedApp[] {
  const q = query.trim().toLowerCase();
  if (!q) return apps;
  return apps.filter(app => app.label.toLowerCase().includes(q) || app.id.toLowerCase().includes(q));
}
