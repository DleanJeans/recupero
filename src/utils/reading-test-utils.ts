import type { ReadingTestLabel, ReadingTestResult, ReadingTestScreen } from '../types/reading-test';

/** How many different screens one test keeps (MAX_SCREENS in ReadingTest.kt). */
export const MAX_READING_TEST_SCREENS = 40;

/** The apps the reading test looks at, in the order they are listed. */
export const READING_TEST_APPS = [
  { packageName: 'com.whatsapp', label: 'WhatsApp', chat: true },
  { packageName: 'com.whatsapp.w4b', label: 'WhatsApp Business', chat: true, optional: true },
  { packageName: 'com.facebook.orca', label: 'Messenger', chat: true },
  { packageName: 'com.anthropic.claude', label: 'Claude', chat: false },
  { packageName: 'com.anthropic.aibo', label: 'Claude Duet', chat: false },
];

/** Words that belong to the chat apps themselves. Every other word of theirs is hidden in the copied report. */
const APP_WORDS = new Set(
  (
    'a ago active add archived at audio back call calls camera chat chats close communities community details edit group ' +
    'hour hours info last learn list main members menu message messages messenger meta ai minute minutes more navigate ' +
    'new now online options people photo picture profile search seen settings status stories switch tap thread today to ' +
    'typing up updates video voice whatsapp yesterday you'
  ).split(' '),
);

/** Hides names and numbers ("Mai Anh, Thread details" -> "••• •••, Thread details") but keeps the label's shape. */
export function hideNames(label: string): string {
  return label.replace(/[\p{L}\p{M}\p{N}'’]+/gu, word =>
    APP_WORDS.has(word.toLowerCase()) ? word : '•'.repeat([...word].length),
  );
}

export function parseReadingTest(json: string): ReadingTestResult {
  try {
    const parsed = JSON.parse(json) as Partial<ReadingTestResult>;
    return { until: parsed.until ?? 0, screens: Array.isArray(parsed.screens) ? parsed.screens : [] };
  } catch {
    return { until: 0, screens: [] };
  }
}

const labelText = (label: ReadingTestLabel) => (label.text ?? label.desc ?? '').trim();

/** WhatsApp gives the chat's title its own view id. */
function readWhatsApp(screen: ReadingTestScreen): string | undefined {
  const title = screen.labels.find(label => label.id === 'conversation_contact_name');
  return title?.text?.trim() || undefined;
}

/** Messenger's title button is described as "Mai Anh, Active 2 hours ago, Thread details" (status only sometimes). */
function readMessenger(screen: ReadingTestScreen): string | undefined {
  for (const label of screen.labels) {
    const parts = label.desc?.split(', ') ?? [];
    if (!label.tap || parts.length < 2 || !/^thread details\.?$/i.test(parts[parts.length - 1])) continue;
    parts.pop();
    if (parts.length > 1 && /^active\b/i.test(parts[parts.length - 1])) parts.pop();
    return parts.join(', ').trim() || undefined;
  }
  return undefined;
}

/** Invisible marks an app can wrap a name in, to keep its reading direction. */
const INVISIBLE = /[\u200b\u2060\u2066-\u2069]/g;
const cleanName = (name: string | null | undefined) => name?.replace(INVISIBLE, '').trim() || undefined;

/** A Claude project page has "Open overview" beside its title. A chat or thread shows only its own title. */
function readClaudeProject(screen: ReadingTestScreen): string | undefined {
  if (!screen.labels.some(label => label.desc === 'Open overview')) return undefined;
  return cleanName(screen.labels.find(label => label.cls === 'TextView' && !label.heading && label.text)?.text);
}

/**
 * Claude Duet titles a channel "recupero channel". The channel's threads have no such button, but like the
 * channel they keep an untappable view named after it at the very top, a little in from the left (a sheet's
 * "Close sheet" and status lines like "Thinking it through" sit flush left). The home screen's is "Everything".
 */
function readDuetChannel(screen: ReadingTestScreen): string | undefined {
  const title = screen.labels
    .map(label => (label.heading && label.tap ? cleanName(label.desc) : undefined))
    .find(desc => desc?.endsWith(' channel'));
  if (title) return title.slice(0, -' channel'.length);
  const view = screen.labels.find(label => label.cls === 'View' && label.top === 0 && label.left > 0 && !label.tap);
  const name = cleanName(view?.desc);
  return name === 'Everything' ? undefined : name;
}

/** The chat, project or channel a screen names, when a rule for its app finds one. */
export function readScreenName(screen: ReadingTestScreen): string | undefined {
  if (screen.p.startsWith('com.whatsapp')) return readWhatsApp(screen);
  if (screen.p === 'com.facebook.orca') return readMessenger(screen);
  if (screen.p === 'com.anthropic.claude') return readClaudeProject(screen);
  return readDuetChannel(screen);
}

export interface ReadingTestAppSummary {
  packageName: string;
  label: string;
  /** Different screens seen. */
  screens: number;
  /** Names found by a rule, newest first. */
  names: string[];
  /** Top-bar text of screens where no rule found a name, newest first. */
  others: string[];
}

/** What the test read per app, for the list on the phone. */
export function summarizeReadingTest(screens: ReadingTestScreen[]): ReadingTestAppSummary[] {
  return READING_TEST_APPS.flatMap(app => {
    const seen = screens.filter(screen => screen.p === app.packageName).sort((a, b) => b.t - a.t);
    if (app.optional && seen.length === 0) return [];
    const names = new Set<string>();
    const others = new Set<string>();
    for (const screen of seen) {
      const name = readScreenName(screen);
      if (name) names.add(name);
      else {
        const text = [...screen.labels.map(labelText), screen.box ?? ''].filter(Boolean).join(' · ');
        if (text) others.add(text);
      }
    }
    return [
      {
        packageName: app.packageName,
        label: app.label,
        screens: seen.length,
        names: [...names],
        others: [...others],
      },
    ];
  });
}

/** The text to send back. People's names in WhatsApp and Messenger are hidden; Claude's titles stay readable. */
export function formatReadingTestReport(screens: ReadingTestScreen[]): string {
  const lines = ['Recupero reading test'];
  for (const app of READING_TEST_APPS) {
    const seen = screens.filter(screen => screen.p === app.packageName).sort((a, b) => a.t - b.t);
    if (app.optional && seen.length === 0) continue;
    const show = (label: string) => JSON.stringify(app.chat ? hideNames(label) : label);
    lines.push('', `${app.label} ${seen[seen.length - 1]?.v ?? ''}`.trimEnd());
    if (seen.length === 0) lines.push('nothing seen');
    seen.forEach((screen, index) => {
      const found = readScreenName(screen) ? 'name found' : 'no name found';
      lines.push(`screen ${index + 1}: ${found}, ${screen.lists} lists skipped`);
      for (const label of screen.labels) {
        const parts = [label.id || '-', label.cls, `${label.left},${label.top}`];
        if (label.text) parts.push(`text ${show(label.text)}`);
        if (label.desc) parts.push(`desc ${show(label.desc)}`);
        if (label.heading) parts.push('heading');
        if (label.tap) parts.push('tap');
        lines.push(`  ${parts.join(' | ')}`);
      }
      if (screen.box) lines.push(`  box ${show(screen.box)}`);
    });
  }
  return lines.join('\n');
}
