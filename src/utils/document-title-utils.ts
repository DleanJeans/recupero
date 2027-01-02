const APP_NAME = 'Recupero';

/** Shown first in the web tab title while a timer is running. */
export const TIMER_RUNNING_MARK = '⏱';

/** Route names whose screen is called something else in the UI (the tab labels). */
const SCREEN_NAMES: Record<string, string> = {
  Home: 'Routines',
  Day: 'Stats',
  ScreenUse: 'Screen use',
  PartMeet: 'Meet a part',
  PartCheckIn: 'Parts check-in',
  PartForm: 'Edit part',
  AwayReport: 'While you were away',
};

/** Browser tab title: "<Screen> | Recupero". Splits CamelCase route names into words. */
export function formatDocumentTitle(routeName: string | undefined, timerRunning = false): string {
  const base = (() => {
    if (!routeName) return APP_NAME;
    const screen = SCREEN_NAMES[routeName] ?? routeName.replace(/([a-z])([A-Z])/g, '$1 $2');
    return `${screen} | ${APP_NAME}`;
  })();
  return timerRunning ? `${TIMER_RUNNING_MARK} ${base}` : base;
}
