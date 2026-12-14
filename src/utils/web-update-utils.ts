// The unit-test tsconfig has no Node types; Expo inlines process.env.EXPO_PUBLIC_* at build time.
declare const process: { env: Record<string, string | undefined> };

/** Id of the web build the page is running, inlined by `expo export` (the commit SHA set in the Web workflow). Empty outside deploys. */
export const RUNNING_WEB_BUILD_ID = process.env.EXPO_PUBLIC_WEB_BUILD_ID ?? '';

/** The Web workflow writes this file next to the exported site, holding the id of the newest deploy. */
export const WEB_BUILD_ID_PATH = '/build-id.json';

/** True when the deployed build differs from the running one. Unknown ids never count as an update. */
export function isNewWebBuild(running: string, deployed: string | null | undefined): boolean {
  return !!running && !!deployed && running !== deployed;
}

/** Reads the deployed build id, bypassing every cache. Returns null if it can't be read. */
export async function fetchDeployedWebBuildId(fetchImpl: typeof fetch = fetch): Promise<string | null> {
  const response = await fetchImpl(`${WEB_BUILD_ID_PATH}?t=${Date.now()}`, { cache: 'no-store' });
  if (!response.ok) return null;
  const body = await response.json();
  return typeof body?.id === 'string' ? body.id : null;
}
