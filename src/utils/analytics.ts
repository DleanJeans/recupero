// Usage analytics (REC-11). Screens opened and a few key actions go to PostHog so the owner can see which
// features get used. Only the event name and short ids/flags are sent, never what was logged (notes, names,
// numbers). This file has no React Native imports, so stores and unit tests can call it; the PostHog client
// is plugged in from App.tsx (src/utils/posthog-client.ts). With no key set, every call does nothing.
declare const process: { env: Record<string, string | undefined> };

/** The key actions sent as events. Add a name here before sending a new one. */
export const ANALYTICS_EVENTS = [
  'log_saved',
  'log_edited',
  'timer_started',
  'task_completed',
  'checklist_finished',
  'guided_routine_added',
  'guided_run_started',
  'measurement_added',
  'mood_logged',
] as const;
export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[number];

export type AnalyticsProps = Record<string, string | number | boolean>;

/** Where events go once the PostHog client is ready */
export interface AnalyticsSink {
  capture: (event: AnalyticsEvent, props?: AnalyticsProps) => void;
  screen: (name: string) => void;
}

export interface AnalyticsConfig {
  key: string;
  host: string;
}

export const DEFAULT_POSTHOG_HOST = 'https://us.i.posthog.com';

/** The PostHog project key and host, or null when no key is set (then nothing is sent) */
export function readAnalyticsConfig(key: string | undefined, host: string | undefined): AnalyticsConfig | null {
  const trimmedKey = key?.trim();
  if (!trimmedKey) return null;
  const trimmedHost = host?.trim().replace(/\/+$/, '');
  return { key: trimmedKey, host: trimmedHost || DEFAULT_POSTHOG_HOST };
}

/** Config from the build's env (Expo inlines EXPO_PUBLIC_* at build time) */
export const analyticsConfig = (): AnalyticsConfig | null =>
  readAnalyticsConfig(process.env.EXPO_PUBLIC_POSTHOG_KEY, process.env.EXPO_PUBLIC_POSTHOG_HOST);

/**
 * True in a browser driven by a script or an AI agent (webdriver, headless Chrome), so test visits to the website
 * aren't counted as people. Phones have neither, so they are never skipped.
 */
export function isAutomatedBrowser(nav: { webdriver?: boolean; userAgent?: string } | undefined): boolean {
  return nav?.webdriver === true || /headless/i.test(nav?.userAgent ?? '');
}

const SAFE_TEXT = /^[A-Za-z0-9_.:-]{1,40}$/;

/**
 * Keeps only values that can't carry what the user wrote: booleans, finite numbers and short id-like strings
 * (letters, digits, _ . : -). Anything else is dropped.
 */
export function cleanProps(props: AnalyticsProps | undefined): AnalyticsProps | undefined {
  if (!props) return undefined;
  const clean: AnalyticsProps = {};
  for (const [name, value] of Object.entries(props)) {
    if (typeof value === 'boolean') clean[name] = value;
    else if (typeof value === 'number' && Number.isFinite(value)) clean[name] = value;
    else if (typeof value === 'string' && SAFE_TEXT.test(value)) clean[name] = value;
  }
  return Object.keys(clean).length > 0 ? clean : undefined;
}

/** Remembers the last screen sent, so a state change that stays on the same screen isn't counted again */
export function createScreenFilter(): (name: string | undefined) => string | null {
  let last: string | undefined;
  return name => {
    if (!name || name === last) return null;
    last = name;
    return name;
  };
}

let sink: AnalyticsSink | null = null;
const screenFilter = createScreenFilter();

/** Plugs in (or, with null, unplugs) the client that sends events */
export function setAnalyticsSink(next: AnalyticsSink | null): void {
  sink = next;
}

/** Sends a key action. Never throws: analytics must not break the action it counts. */
export function trackEvent(event: AnalyticsEvent, props?: AnalyticsProps): void {
  if (!sink) return;
  try {
    sink.capture(event, cleanProps(props));
  } catch {
    // ignore
  }
}

/** Sends a screen view when the screen changed since the last one sent */
export function trackScreen(name: string | undefined): void {
  if (!sink) return;
  const screen = screenFilter(name);
  if (!screen) return;
  try {
    sink.screen(screen);
  } catch {
    // ignore
  }
}
