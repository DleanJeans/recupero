import { v4 as uuidv4 } from 'uuid';
import { AppUsage } from '../../modules/app-usage';
import { useBehaviorStore } from '../store/behavior-store';
import { getAllNameLinks, useNameTrackingStore } from '../store/name-tracking-store';
import { usePeopleStore } from '../store/people-store';
import type { NameMark, NameSession, NameTarget, SentMark } from '../types/name-tracking';
import { APP_USAGE_MAX_WINDOW_MS, buildAppSessions } from './app-usage-utils';
import { MS_PER_DAY } from './date-utils';
import type { NameRow } from './name-tracking-utils';
import {
  buildNameSessions,
  getProjectBehaviors,
  nameKey,
  planScreenContacts,
  resolveAutoSubMarks,
  toChatTimes,
  toSentSessions,
} from './name-tracking-utils';
import { getSubBehaviors, type SubMark } from './sub-behavior-utils';

/** Reading names needs native code that older APKs don't have. */
export const canReadNames = () => AppUsage?.setNameTracking != null;

const readMarks = async (now: number): Promise<NameMark[]> => (await AppUsage?.getNameMarks?.(0, now)) ?? [];

/** Noticing sent messages needs a newer APK than reading names. */
export const canNoticeSends = () => AppUsage?.getSentMarks != null;

/** The message noticed last, for showing that it works. */
export const readLastSent = async (): Promise<SentMark | undefined> =>
  (await AppUsage?.getSentMarks?.(0, Date.now()))?.at(-1);

const readSentSessions = async (start: number): Promise<NameSession[]> =>
  toSentSessions((await AppUsage?.getSentMarks?.(start, Date.now())) ?? []);

/** The last week's time by name, matched or not, read from the phone. Undefined where names can't be read. */
export async function readNameSessions(sinceTs?: number): Promise<NameSession[] | undefined> {
  if (!AppUsage?.getNameMarks || !AppUsage.hasPermission()) return undefined;
  const now = Date.now();
  const marks = await readMarks(now);
  if (marks.length === 0) return [];
  const start = Math.max(sinceTs ?? 0, now - APP_USAGE_MAX_WINDOW_MS);
  return buildNameSessions(buildAppSessions(await AppUsage.queryEvents(start, now)), marks);
}

/** Switches made by the project on screen, pointed at what each project is matched to now. */
export async function pointAutoSubMarks(marks: SubMark[]): Promise<SubMark[]> {
  if (!marks.some(mark => mark.auto)) return marks;
  const names = await readMarks(Date.now());
  return resolveAutoSubMarks(marks, names, useBehaviorStore.getState().behaviors, getAllNameLinks());
}

/** Moves the last week's Claude and Claude Duet logs to the sub-behaviors their projects are matched to now. */
async function retagProjectLogs(): Promise<void> {
  if (!AppUsage?.getSubMarks) return;
  const now = Date.now();
  const marks = await pointAutoSubMarks(await AppUsage.getSubMarks(0, now));
  useBehaviorStore.getState().applySubMarks(marks, now - APP_USAGE_MAX_WINDOW_MS);
}

/** Keeps the time spent in matched chats, and logs a message contact for a message sent or a minute with someone. */
export async function syncNameTimes(): Promise<void> {
  const store = useNameTrackingStore.getState();
  if (!store.apps.messenger && !store.apps.whatsapp) return;
  const now = Date.now();
  // An hour back, so a chat that was still open last time is read whole
  const since = store.syncedUntil ? store.syncedUntil - 60 * 60_000 : undefined;
  const sessions = await readNameSessions(since);
  if (!sessions) return;
  const links = getAllNameLinks();
  const sent = store.countAsContact ? await readSentSessions(since ?? 0) : [];
  const { people, contacts } = usePeopleStore.getState();
  store.addChatTimes(toChatTimes(sessions, links, people));
  if (store.countAsContact) {
    const chats = [...sessions, ...sent];
    for (const { personId, ts } of planScreenContacts(chats, links, people, contacts, store.syncedUntil)) {
      usePeopleStore.getState().logContact(personId, 'message', ts, 'screen');
    }
  }
  store.setSyncedUntil(now);
}

/** Matches a name (or unmatches it), and moves the week's time it already has along. */
export async function matchName(row: Pick<NameRow, 'kind' | 'name'>, target: NameTarget | undefined): Promise<void> {
  const store = useNameTrackingStore.getState();
  store.setLink(row.kind, row.name, target);
  if (row.kind === 'project') return retagProjectLogs();
  if (target?.type !== 'person' && target?.type !== 'group') return store.dropChatTimes(row.name);
  const sessions = await readNameSessions();
  const own = (sessions ?? []).filter(session => nameKey(session.name) === nameKey(row.name));
  const sent = (await readSentSessions(0)).filter(session => nameKey(session.name) === nameKey(row.name));
  const links = getAllNameLinks();
  const { people, contacts } = usePeopleStore.getState();
  store.addChatTimes(toChatTimes(own, links, people));
  if (target.type !== 'person' || !store.countAsContact) return;
  // Today's chats count too; older ones would move a Social level long passed
  const chats = [...own, ...sent];
  for (const { personId, ts } of planScreenContacts(chats, links, people, contacts, Date.now() - MS_PER_DAY)) {
    usePeopleStore.getState().logContact(personId, 'message', ts, 'screen');
  }
}

/**
 * The ids of the sub-behavior called `name` under every behaviour that tracks Claude or Claude Duet, adding it where
 * it's missing, so a project's time lands on it from both apps.
 */
export function ensureProjectSub(name: string): string[] {
  const { behaviors, setSubBehaviors } = useBehaviorStore.getState();
  const tracking = getProjectBehaviors(behaviors);
  const like = tracking.flatMap(getSubBehaviors).find(sub => nameKey(sub.name) === nameKey(name));
  return tracking.map(behavior => {
    const subs = getSubBehaviors(behavior);
    const existing = subs.find(sub => nameKey(sub.name) === nameKey(name));
    if (existing) return existing.id;
    const added = { ...(like ?? { name: name.trim(), xp: true }), id: uuidv4() };
    setSubBehaviors(behavior.id, [...subs, added]);
    return added.id;
  });
}

/** Takes names nobody matched out of what the phone noted, with their time. */
export function forgetNames(rows: NameRow[]): void {
  const names = rows.flatMap(row => row.packages.map(packageName => ({ packageName, name: row.name })));
  if (names.length > 0) AppUsage?.forgetNames?.(JSON.stringify(names));
}
