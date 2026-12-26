/** The floating pill is opt-in on the phone; the web build (where it sits in the sidebar) always shows it. */
export function shouldShowUpdatePill(isReady: boolean, showUpdatePill: boolean, isWeb: boolean): boolean {
  return isReady && (isWeb || showUpdatePill);
}

/** What a tap on "Check for update" does once a new version is downloaded (or found, on web). */
export function stepAfterDownload(applyOnNextLaunch: boolean): 'ready' | 'restarting' {
  return applyOnNextLaunch ? 'ready' : 'restarting';
}
