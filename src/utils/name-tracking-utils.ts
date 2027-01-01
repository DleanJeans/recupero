import type { AppUsageSession } from '../types/app-usage';
import type { BehaviorEntry, SubBehavior } from '../types/behavior';
import type { ChatTime, NameKind, NameLink, NameMark, NameSession, NameTarget, SentMark } from '../types/name-tracking';
import type { Person, PersonContact } from '../types/person';
import { CHAT_SESSION_GAP_MS, matchPersonBySender } from './people-utils';
import type { PersonLabels } from './person-label-utils';
import { getOtherSubId, getSubBehaviors, SUB_COLORS, type SubMark } from './sub-behavior-utils';

export type NameAppId = 'messenger' | 'whatsapp' | 'claude' | 'duet';

export interface NameApp {
  id: NameAppId;
  label: string;
  kind: NameKind;
  packages: string[];
  color: string;
  hint: string;
}

/** The apps names can be read in, in the order they are listed. */
export const NAME_APPS: NameApp[] = [
  {
    id: 'messenger',
    label: 'Messenger',
    kind: 'chat',
    packages: ['com.facebook.orca'],
    color: '#0a84ff',
    hint: 'Chats by person',
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    kind: 'chat',
    packages: ['com.whatsapp', 'com.whatsapp.w4b'],
    color: '#1fa855',
    hint: 'Chats by person',
  },
  {
    id: 'claude',
    label: 'Claude',
    kind: 'project',
    packages: ['com.anthropic.claude'],
    color: '#c96442',
    hint: 'Time by project',
  },
  {
    id: 'duet',
    label: 'Claude Duet',
    kind: 'project',
    packages: ['com.anthropic.aibo'],
    color: '#8b6bd9',
    hint: 'Time by channel',
  },
];

export type NameAppSwitches = Partial<Record<NameAppId, boolean>>;

export const getNameApp = (packageName: string) => NAME_APPS.find(app => app.packages.includes(packageName));

/** Names compare without case. Same as keyOf in NameTracking.kt. */
export const nameKey = (name: string) => name.trim().toLowerCase();

export const nameLinkId = (kind: NameKind, name: string) => `${kind}:${nameKey(name)}`;

/** The same app coming back within this long carries on with the name it had. */
const CARRY_MS = 2 * 60_000;
/** The first look at a screen comes a moment after the app opens; its name counts from the opening. */
const FIRST_LOOK_MS = 5_000;
/** Pieces of the same chat closer than this are one. */
const JOIN_MS = 60_000;

/** Splits the time in the read apps by the name on screen. Time with no name is left out. */
export function buildNameSessions(appSessions: AppUsageSession[], marks: NameMark[]): NameSession[] {
  const result: NameSession[] = [];
  const packages = new Set(marks.map(mark => mark.packageName));
  for (const packageName of packages) {
    const own = marks.filter(mark => mark.packageName === packageName).sort((a, b) => a.timestamp - b.timestamp);
    const sessions = appSessions.filter(s => s.packageName === packageName).sort((a, b) => a.start - b.start);
    let next = 0;
    let current: NameMark | undefined;
    let lastEnd = Number.NEGATIVE_INFINITY;
    const add = (mark: NameMark | undefined, start: number, end: number) => {
      if (!mark?.name || end <= start) return;
      const { name, group, code } = mark;
      const last = result[result.length - 1];
      if (last?.packageName === packageName && nameKey(last.name) === nameKey(name) && start - last.end < JOIN_MS) {
        last.end = end;
        if (group) last.group = true;
        return;
      }
      result.push({ packageName, name, start, end, ...(group ? { group } : {}), ...(code ? { code } : {}) });
    };
    for (const session of sessions) {
      while (next < own.length && own[next].timestamp <= session.start) current = own[next++];
      // A name from an earlier visit says nothing about this one until the screen is read again
      const readAt = current?.timestamp ?? Number.NEGATIVE_INFINITY;
      if (session.start - Math.max(lastEnd, readAt) > CARRY_MS) current = undefined;
      let from = session.start;
      if (own[next] && own[next].timestamp - session.start <= FIRST_LOOK_MS && own[next].timestamp < session.end) {
        current = own[next++];
      }
      while (next < own.length && own[next].timestamp < session.end) {
        add(current, from, own[next].timestamp);
        from = own[next].timestamp;
        current = own[next++];
      }
      add(current, from, session.end);
      lastEnd = session.end;
    }
  }
  return result.sort((a, b) => a.start - b.start);
}

const findLink = (links: NameLink[], kind: NameKind, name: string) => {
  const id = nameLinkId(kind, name);
  return links.find(link => link.id === id);
};

/** Who a chat is with: the match made by hand, else someone in People by that name, else a group WhatsApp points out. */
export function resolveChat(
  name: string,
  group: boolean | undefined,
  links: NameLink[],
  people: Person[],
): NameTarget | undefined {
  const target = findLink(links, 'chat', name)?.target;
  if (target && (target.type !== 'person' || people.some(person => person.id === target.personId))) return target;
  if (group) return { type: 'group' };
  const person = matchPersonBySender(name, people);
  return person ? { type: 'person', personId: person.id } : undefined;
}

/** The behaviours that log time in Claude or Claude Duet. */
export function getProjectBehaviors(behaviors: BehaviorEntry[]): BehaviorEntry[] {
  return behaviors.filter(
    b => b.archivedAt == null && b.autoTrackApp && getNameApp(b.autoTrackApp.packageName)?.kind === 'project',
  );
}

/** The sub-behavior a project, channel or code means for one behaviour: the match made by hand, else the same name. */
export function resolveSub(behavior: BehaviorEntry, name: string, links: NameLink[]): SubBehavior | undefined {
  const subs = getSubBehaviors(behavior);
  const target = findLink(links, 'project', name)?.target;
  if (target?.type === 'ignored') return undefined;
  if (target?.type === 'sub') {
    const picked = subs.find(sub => target.subIds.includes(sub.id));
    if (picked) return picked;
  }
  return subs.find(sub => nameKey(sub.name) === nameKey(name));
}

export interface NameTrackingConfig {
  packages: string[];
  /** Per app: sub-behavior id by lowercase name. */
  subs: Record<string, Record<string, string>>;
  /** Per app: where time without a known project goes. Missing when its behaviour has no sub-behaviors. */
  other: Record<string, string>;
  /** The chat apps to notice sent messages in. */
  sends: string[];
}

/** What the phone's reader needs to switch Claude's sub-behavior with Recupero closed. */
export function buildNameTrackingConfig(
  apps: NameAppSwitches,
  behaviors: BehaviorEntry[],
  links: NameLink[],
  countAsContact: boolean,
): NameTrackingConfig {
  const on = NAME_APPS.filter(app => apps[app.id]);
  const config: NameTrackingConfig = {
    packages: on.flatMap(app => app.packages),
    subs: {},
    other: {},
    sends: countAsContact ? on.filter(app => app.kind === 'chat').flatMap(app => app.packages) : [],
  };
  for (const behavior of getProjectBehaviors(behaviors)) {
    const packageName = behavior.autoTrackApp?.packageName;
    if (!packageName || !config.packages.includes(packageName) || !behavior.subBehaviors?.length) continue;
    const names = [...behavior.subBehaviors.map(sub => sub.name), ...links.map(link => link.name)];
    const subs: Record<string, string> = {};
    for (const name of names) {
      const sub = resolveSub(behavior, name, links);
      if (sub && nameKey(name)) subs[nameKey(name)] = sub.id;
    }
    config.subs[packageName] = subs;
    config.other[packageName] = getOtherSubId(behavior);
  }
  return config;
}

/**
 * Points the switches made by the project on screen at what that project is matched to now, so a match made later
 * also moves the time from before it. Taps on the overlay stay as they are.
 */
export function resolveAutoSubMarks(
  marks: SubMark[],
  names: NameMark[],
  behaviors: BehaviorEntry[],
  links: NameLink[],
): SubMark[] {
  if (!marks.some(mark => mark.auto)) return marks;
  const sorted = [...names].sort((a, b) => a.timestamp - b.timestamp);
  const byPackage = new Map(getProjectBehaviors(behaviors).map(b => [b.autoTrackApp?.packageName, b]));
  return marks.map(mark => {
    const behavior = mark.auto ? byPackage.get(mark.packageName) : undefined;
    if (!behavior) return mark;
    let name: string | undefined;
    for (const seen of sorted) {
      if (seen.timestamp > mark.timestamp) break;
      if (seen.packageName === mark.packageName) name = seen.name;
    }
    if (name == null) return mark;
    const sub = name ? resolveSub(behavior, name, links) : undefined;
    return { ...mark, subId: sub?.id ?? getOtherSubId(behavior) };
  });
}

/** Chat time worth keeping: with a person in People, or in a group you confirmed. New names are left on the phone. */
export function toChatTimes(sessions: NameSession[], links: NameLink[], people: Person[]): ChatTime[] {
  const times: ChatTime[] = [];
  for (const { packageName, name, start, end } of sessions) {
    if (getNameApp(packageName)?.kind !== 'chat') continue;
    const target = resolveChat(name, undefined, links, people);
    if (target?.type !== 'person' && target?.type !== 'group') continue;
    const group = target.type === 'group';
    times.push({ id: `${packageName}-${start}`, packageName, name, start, end, ...(group ? { group } : {}) });
  }
  return times;
}

/** Adds newly read time to the kept time. What was read again replaces the old piece it overlaps. */
export function mergeChatTimes(kept: ChatTime[], read: ChatTime[], max: number): ChatTime[] {
  let result = kept;
  for (const time of read) {
    const same = result.filter(
      old =>
        old.packageName === time.packageName &&
        nameKey(old.name) === nameKey(time.name) &&
        old.start <= time.end &&
        time.start <= old.end,
    );
    const start = Math.min(time.start, ...same.map(old => old.start));
    const end = Math.max(time.end, ...same.map(old => old.end));
    const [first] = same;
    if (same.length === 1 && first.start === start && first.end === end && first.group === time.group) continue;
    result = [...result.filter(old => !same.includes(old)), { ...time, id: first?.id ?? time.id, start, end }];
  }
  return result === kept ? kept : result.sort((a, b) => a.start - b.start).slice(-max);
}

/** A chat counts as contact after this long in it, without a message sent. */
export const CHAT_CONTACT_MS = 60_000;

/** Sent messages as moments in their chats, to plan contacts with next to the time spent there. */
export const toSentSessions = (marks: SentMark[]): NameSession[] =>
  marks.map(({ timestamp, packageName, name, group }) => ({
    packageName,
    name,
    start: timestamp,
    end: timestamp,
    sent: true,
    ...(group ? { group } : {}),
  }));

/**
 * Message contacts for messages sent and time spent in a chat: one per person per sitting (a break of 30 minutes
 * starts a new one), unless a message contact is already there. Only sittings that went on after `sinceTs` count.
 */
export function planScreenContacts(
  sessions: NameSession[],
  links: NameLink[],
  people: Person[],
  contacts: PersonContact[],
  sinceTs: number,
): { personId: string; ts: number }[] {
  const sittings = new Map<string, { start: number; end: number; ms: number; sent: boolean }[]>();
  for (const session of [...sessions].sort((a, b) => a.start - b.start)) {
    if (getNameApp(session.packageName)?.kind !== 'chat') continue;
    const target = resolveChat(session.name, session.group, links, people);
    if (target?.type !== 'person') continue;
    const own = sittings.get(target.personId) ?? [];
    sittings.set(target.personId, own);
    const last = own[own.length - 1];
    const ms = session.end - session.start;
    if (last && session.start - last.end < CHAT_SESSION_GAP_MS) {
      last.end = Math.max(last.end, session.end);
      last.ms += ms;
      if (session.sent) last.sent = true;
    } else {
      own.push({ start: session.start, end: session.end, ms, sent: session.sent === true });
    }
  }
  const plan: { personId: string; ts: number }[] = [];
  for (const [personId, own] of sittings) {
    for (const sitting of own) {
      if ((!sitting.sent && sitting.ms < CHAT_CONTACT_MS) || sitting.end <= sinceTs) continue;
      const logged = contacts.some(
        contact =>
          contact.personId === personId &&
          contact.kind === 'message' &&
          contact.ts > sitting.start - CHAT_SESSION_GAP_MS &&
          contact.ts < sitting.end + CHAT_SESSION_GAP_MS,
      );
      if (!logged) plan.push({ personId, ts: sitting.end });
    }
  }
  return plan.sort((a, b) => a.ts - b.ts);
}

export interface NameRow {
  id: string;
  kind: NameKind;
  name: string;
  /** Where it was seen: app names, or "Code in thread titles". Empty for a match not seen lately. */
  seenIn: string;
  packages: string[];
  ms: number;
  group: boolean;
}

/** One row per name: the ones seen lately, most time first, then matches that weren't. */
export function buildNameRows(kind: NameKind, sessions: NameSession[], links: NameLink[]): NameRow[] {
  const rows = new Map<string, NameRow & { code: boolean }>();
  for (const session of sessions) {
    if (getNameApp(session.packageName)?.kind !== kind) continue;
    const id = nameLinkId(kind, session.name);
    const row = rows.get(id) ?? {
      id,
      kind,
      name: session.name,
      seenIn: '',
      packages: [],
      ms: 0,
      group: false,
      code: true,
    };
    rows.set(id, row);
    row.ms += session.end - session.start;
    if (session.group) row.group = true;
    if (!session.code) row.code = false;
    if (!row.packages.includes(session.packageName)) row.packages.push(session.packageName);
  }
  const seen = [...rows.values()].map(({ code, ...row }) => {
    const apps = NAME_APPS.filter(app => app.packages.some(name => row.packages.includes(name)));
    return { ...row, seenIn: code ? 'Code in thread titles' : apps.map(app => app.label).join(', ') };
  });
  const rest = links
    .filter(link => link.kind === kind && !rows.has(link.id))
    .map(link => ({ id: link.id, kind, name: link.name, seenIn: '', packages: [], ms: 0, group: false }));
  return [...seen.sort((a, b) => b.ms - a.ms), ...rest];
}

export interface TimePart {
  key: string;
  label: string;
  ms: number;
  color?: string;
}

const overlap = (start: number, end: number, from: number, to: number) =>
  Math.max(0, Math.min(end, to) - Math.max(start, from));

/** Chat time between two moments per person or group, most first. New names are one part, "Not matched yet". */
export function getChatParts(
  sessions: NameSession[],
  links: NameLink[],
  people: Person[],
  from: number,
  to: number,
  labels?: PersonLabels,
): TimePart[] {
  const parts = new Map<string, TimePart>();
  for (const session of sessions) {
    const ms = overlap(session.start, session.end, from, to);
    if (ms === 0 || getNameApp(session.packageName)?.kind !== 'chat') continue;
    const target = resolveChat(session.name, session.group, links, people);
    if (target?.type === 'ignored') continue;
    const person = target?.type === 'person' ? people.find(item => item.id === target.personId) : undefined;
    const key = person?.id ?? (target?.type === 'group' ? nameLinkId('chat', session.name) : '');
    const label =
      (person && (labels?.get(person.id) ?? person.name)) ?? (key ? `${session.name} (group)` : 'Not matched yet');
    const part = parts.get(key) ?? { key, label, ms: 0 };
    part.ms += ms;
    parts.set(key, part);
  }
  return [...parts.values()].sort((a, b) => Number(!a.key) - Number(!b.key) || b.ms - a.ms);
}

/** Claude and Claude Duet time between two moments per sub-behavior, by name so both apps add up; "Other" comes last. */
export function getProjectParts(
  behaviors: BehaviorEntry[],
  colorOf: (behavior: BehaviorEntry, subId: string) => string,
  from: number,
  to: number,
): TimePart[] {
  const parts = new Map<string, TimePart>();
  for (const behavior of getProjectBehaviors(behaviors)) {
    const otherId = getOtherSubId(behavior);
    for (const log of behavior.logs) {
      const ms = log.endTimestamp == null ? 0 : overlap(log.timestamp, log.endTimestamp, from, to);
      if (ms === 0) continue;
      const sub = getSubBehaviors(behavior).find(item => item.id === log.subId && item.id !== otherId);
      const key = sub ? nameKey(sub.name) : '';
      const part = parts.get(key) ?? {
        key,
        label: sub?.name ?? 'Other',
        ms: 0,
        ...(sub ? { color: colorOf(behavior, sub.id) } : {}),
      };
      part.ms += ms;
      parts.set(key, part);
    }
  }
  const sorted = [...parts.values()].sort((a, b) => Number(!a.key) - Number(!b.key) || b.ms - a.ms);
  // Subs of two behaviours can share a colour, which would make their dots look like one project
  const used = new Set<string>();
  return sorted.map(part => {
    if (!part.color) return part;
    const color = used.has(part.color) ? (SUB_COLORS.find(other => !used.has(other)) ?? part.color) : part.color;
    used.add(color);
    return { ...part, color };
  });
}

/** Time in chats with one person between two moments. */
export function getPersonChatMs(
  personId: string,
  times: ChatTime[],
  links: NameLink[],
  people: Person[],
  from: number,
  to: number,
): number {
  let total = 0;
  for (const time of times) {
    const ms = overlap(time.start, time.end, from, to);
    if (ms === 0) continue;
    const target = resolveChat(time.name, undefined, links, people);
    if (target?.type === 'person' && target.personId === personId) total += ms;
  }
  return total;
}
