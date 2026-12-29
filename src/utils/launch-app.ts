import { AppUsage } from '../../modules/app-usage';

/** True on builds whose native module can open another app (older builds lack it). */
export function canLaunchApps(): boolean {
  return typeof AppUsage?.launchApp === 'function';
}

/** Opens an app by package name. Returns false when this build can't, or the app is missing. */
export function launchApp(packageName: string): boolean {
  try {
    return AppUsage?.launchApp?.(packageName) ?? false;
  } catch (error) {
    console.warn('Could not open app', packageName, error);
    return false;
  }
}

/** True when the floating timer can be drawn over other apps (the "Display over other apps" permission). */
export function canShowTimerOverlay(): boolean {
  try {
    return AppUsage?.canDrawOverlays?.() ?? false;
  } catch {
    return false;
  }
}

/** True on builds that have the floating timer at all. */
export function hasTimerOverlay(): boolean {
  return typeof AppUsage?.startTimerOverlay === 'function';
}

export function openTimerOverlaySettings(): void {
  try {
    AppUsage?.openOverlaySettings?.();
  } catch (error) {
    console.warn('Could not open overlay settings', error);
  }
}

/** Whether the user dismissed or hid the floating timer. Null on builds that can't say (before the Settings switch). */
export function isTimerOverlayHidden(): boolean | null {
  try {
    return AppUsage?.isTimerOverlayHidden?.() ?? null;
  } catch (error) {
    console.warn('Could not read the floating timer choice', error);
    return null;
  }
}

/** Whether this device has the floating timer setting (Android only; older APKs show how to get it). */
export function hasFloatingTimerSetting(): boolean {
  return isTimerOverlayHidden() != null || hasTimerOverlay();
}

/** Brings the floating timer back, or hides it in every app. */
export function setTimerOverlayShown(shown: boolean): void {
  try {
    AppUsage?.setTimerOverlayShown?.(shown);
  } catch (error) {
    console.warn('Could not change the floating timer', error);
  }
}
