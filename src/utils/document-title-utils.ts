const APP_NAME = 'Recupero';

/** Route names whose screen is called something else in the UI (the tab labels). */
const SCREEN_NAMES: Record<string, string> = {
  Home: 'Routines',
  Day: 'Stats',
};

/** Browser tab title: "<Screen> | Recupero". Splits CamelCase route names into words. */
export function formatDocumentTitle(routeName: string | undefined): string {
  if (!routeName) return APP_NAME;
  const screen = SCREEN_NAMES[routeName] ?? routeName.replace(/([a-z])([A-Z])/g, '$1 $2');
  return `${screen} | ${APP_NAME}`;
}
