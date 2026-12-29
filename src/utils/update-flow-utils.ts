import type { UpdateStatus } from '../hooks/use-check-update';

/** The floating pill is opt-in on the phone; the web build (where it sits in the sidebar) always shows it. */
export function shouldShowUpdatePill(isReady: boolean, showUpdatePill: boolean, isWeb: boolean): boolean {
  return isReady && (isWeb || showUpdatePill);
}

/** What a tap on "Check for update" does once a new version is downloaded (or found, on web). */
export function stepAfterDownload(applyOnNextLaunch: boolean): 'ready' | 'restarting' {
  return applyOnNextLaunch ? 'ready' : 'restarting';
}

export interface UpdateButtonState {
  icon: 'cloud-download-outline' | 'reload' | 'checkmark' | 'alert';
  label: string;
  /** Red dot: a new version is waiting */
  dot: boolean;
}

const UPDATE_LABELS: Record<UpdateStatus, string> = {
  idle: 'Check for updates',
  checking: 'Checking…',
  downloading: 'Downloading…',
  ready: 'Update ready · restart',
  restarting: 'Restarting…',
  upToDate: 'Up to date',
  error: 'Update failed · retry',
};

/** Icon and spoken label of the round update button in All screens. While busy it shows a spinner instead. */
export function updateButtonState(status: UpdateStatus, isReady: boolean): UpdateButtonState {
  const busy = status === 'checking' || status === 'downloading' || status === 'restarting';
  if (busy) return { icon: 'cloud-download-outline', label: UPDATE_LABELS[status], dot: false };
  if (isReady && status !== 'error') return { icon: 'reload', label: UPDATE_LABELS.ready, dot: true };
  if (status === 'upToDate') return { icon: 'checkmark', label: UPDATE_LABELS.upToDate, dot: false };
  if (status === 'error') return { icon: 'alert', label: UPDATE_LABELS.error, dot: false };
  return { icon: 'cloud-download-outline', label: UPDATE_LABELS.idle, dot: false };
}
