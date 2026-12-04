export type ApkRelease = { name: string; url: string; publishedAt: Date };

const RELEASES_URL = 'https://api.github.com/repos/DleanJeans/recupero/releases?per_page=20';

/** Release names are recupero-dev-preview-<time> for preview builds and recupero-dev-<time> for development builds. */
export function releasePrefixForChannel(channel: string | null): string | null {
  if (channel === 'preview') return 'recupero-dev-preview-';
  if (channel === 'development') return 'recupero-dev-';
  return null;
}

function matchesPrefix(name: string, prefix: string): boolean {
  if (!name.startsWith(prefix)) return false;
  // `recupero-dev-` must not match preview builds.
  return prefix !== 'recupero-dev-' || !name.startsWith('recupero-dev-preview-');
}

/** Newest release of this build's kind, or null. */
export function pickLatestRelease(
  releases: { name?: string; html_url?: string; published_at?: string; created_at?: string; draft?: boolean }[],
  prefix: string,
): ApkRelease | null {
  let best: ApkRelease | null = null;
  for (const release of releases) {
    const name = release.name ?? '';
    const date = new Date(release.published_at ?? release.created_at ?? '');
    if (release.draft || !release.html_url || !matchesPrefix(name, prefix) || Number.isNaN(date.getTime())) continue;
    if (!best || date > best.publishedAt) best = { name, url: release.html_url, publishedAt: date };
  }
  return best;
}

/** APK builds only happen for native changes, so a release newer than the installed APK means an APK update is needed. */
export function isNewerThanInstall(release: ApkRelease, installedAt: Date | null): boolean {
  return installedAt != null && release.publishedAt.getTime() > installedAt.getTime();
}

export async function fetchLatestApkRelease(prefix: string): Promise<ApkRelease | null> {
  const response = await fetch(RELEASES_URL, { headers: { Accept: 'application/vnd.github+json' } });
  if (!response.ok) return null;
  return pickLatestRelease(await response.json(), prefix);
}
