import type { JournalLinkType, JournalRef, JournalRefs } from '../types/journal';
import type { TaskEntry } from '../types/task';
import { getActiveBehaviors } from './archive-utils';
import { addDaysToDateString, formatDateDisplay } from './date-utils';
import { getIconImageUrl, type IconValue, iconText, parseIcon } from './icon-utils';
import { findJournalLinks, journalRefKey } from './journal-text-utils';
import { getPickableTasks, LINK_TYPE_EMOJIS, type LinkTargets, resolveLinkTarget } from './metadata-link-utils';
import { getOtherNames } from './social-name-utils';
import { findTaskForNotes, normalizeTaskText } from './task-match-utils';

export const JOURNAL_TYPE_LABELS: Record<JournalLinkType, string> = {
  person: 'Person',
  task: 'Task',
  behavior: 'Behavior',
};

export interface JournalLinkOptions {
  today: string;
  /** "Hide private behaviors" is on. */
  hidePrivate: boolean;
}

const isTaskDone = (task: TaskEntry) => task.completedDates.length > 0;

/** When an open task is for: "Today", "Tomorrow", "Dec 27", or its tab for tasks without a day. */
export function describeTaskDay(task: TaskEntry, today: string): string {
  if (task.list === 'someday') return 'Later';
  if (task.list === 'shopping') return 'To buy';
  if (task.scheduledDate <= today) return 'Today';
  if (task.scheduledDate === addDaysToDateString(today, 1)) return 'Tomorrow';
  return formatDateDisplay(task.scheduledDate).replace(/, \d{4}$/, '');
}

/** How the items linked in a page look now, for the editor to draw. */
export function buildJournalRefs(
  text: string,
  targets: LinkTargets,
  { today, hidePrivate }: JournalLinkOptions,
): JournalRefs {
  const refs: JournalRefs = {};
  for (const link of findJournalLinks(text)) {
    const key = journalRefKey(link.type, link.id);
    refs[key] ??= buildJournalRef(link.type, link.id, targets, { today, hidePrivate });
  }
  return refs;
}

export function buildJournalRef(
  type: JournalLinkType,
  id: string,
  targets: LinkTargets,
  { today, hidePrivate }: JournalLinkOptions,
): JournalRef {
  // The page reads as it was written, so without the partner after a shared name
  const target = resolveLinkTarget(type, id, { ...targets, labels: undefined });
  if (!target) return { label: '', icon: '', gone: true };
  if (type === 'behavior' && hidePrivate && targets.behaviors.find(behavior => behavior.id === id)?.private) {
    return { label: 'Private', icon: '🔒', private: true };
  }
  const ref: JournalRef = { label: target.label, icon: iconText(target.icon) || LINK_TYPE_EMOJIS[type] };
  const parsed = parseIcon(target.icon);
  const uri = getIconImageUrl(parsed);
  if (uri) ref.image = { uri, ...(parsed.kind === 'image' ? parsed.crop : undefined) };
  if (type !== 'task') return ref;
  const task = targets.tasks?.find(item => item.id === id);
  if (!task) return ref;
  return { ...ref, note: describeTaskDay(task, today), done: isTaskDone(task) };
}

export interface JournalPickerItem {
  type: JournalLinkType;
  id: string;
  /** The name that goes into the page. */
  label: string;
  /** What the list shows when it is more than that, for two people who share a name. */
  shown?: string;
  icon?: IconValue;
  hint: string;
}

const EMPTY_PER_TYPE = 2;
const MAX_ITEMS = 12;

/** People, open tasks and behaviors for what's typed after "@", names that start with it first. */
export function getJournalPickerItems(
  query: string,
  targets: LinkTargets,
  { today, hidePrivate }: JournalLinkOptions,
): JournalPickerItem[] {
  const people = targets.people.map(
    (person): JournalPickerItem => ({
      type: 'person',
      id: person.id,
      label: person.name,
      shown: targets.labels?.get(person.id),
      icon: person.emoji,
      hint: JOURNAL_TYPE_LABELS.person,
    }),
  );
  const tasks = getPickableTasks(targets.tasks)
    .filter(task => !isTaskDone(task))
    .map(
      (task): JournalPickerItem => ({
        type: 'task',
        id: task.id,
        label: task.title,
        icon: task.icon,
        hint: `${JOURNAL_TYPE_LABELS.task} · ${describeTaskDay(task, today)}`,
      }),
    );
  const behaviors = getActiveBehaviors([...targets.behaviors])
    .filter(behavior => !hidePrivate || !behavior.private)
    .sort((a, b) => (b.lastTimestamp ?? 0) - (a.lastTimestamp ?? 0))
    .map(
      (behavior): JournalPickerItem => ({
        type: 'behavior',
        id: behavior.id,
        label: behavior.name,
        icon: behavior.icon,
        hint: JOURNAL_TYPE_LABELS.behavior,
      }),
    );
  const wanted = normalizeTaskText(query);
  if (!wanted) return [people, tasks, behaviors].flatMap(list => list.slice(0, EMPTY_PER_TYPE));
  const nicknames = new Map(targets.people.map(person => [person.id, getOtherNames(person).join(', ')]));
  const rank = (item: JournalPickerItem) => {
    const name = normalizeTaskText(item.label);
    if (name === wanted) return 0;
    if (name.startsWith(wanted) || normalizeTaskText(item.shown ?? '').startsWith(wanted)) return 1;
    if (name.includes(wanted)) return 2;
    return item.type === 'person' && normalizeTaskText(nicknames.get(item.id) ?? '').includes(wanted) ? 3 : -1;
  };
  return [...people, ...tasks, ...behaviors]
    .map((item, index) => ({ item, index, rank: rank(item) }))
    .filter(entry => entry.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .slice(0, MAX_ITEMS)
    .map(entry => entry.item);
}

/** Whether a new item can be made from the words: something is typed and nothing has exactly that name. */
export function canCreateFromQuery(query: string, items: ReadonlyArray<JournalPickerItem>): boolean {
  const wanted = query.trim().toLowerCase();
  return wanted !== '' && !items.some(item => item.label.trim().toLowerCase() === wanted);
}

/** The open task a checkbox line seems to be about, to link instead of making a second one. */
export function findOpenTaskForLine(line: string, tasks: ReadonlyArray<TaskEntry>): TaskEntry | undefined {
  return findTaskForNotes(
    line,
    tasks.filter(task => !isTaskDone(task)),
  )?.task;
}

/** The people linked in a page, the last one named first. */
export function getPagePeople(text: string, people: LinkTargets['people']): LinkTargets['people'] {
  const ids = findJournalLinks(text)
    .filter(link => link.type === 'person')
    .map(link => link.id)
    .reverse();
  return [...new Set(ids)].flatMap(id => people.find(person => person.id === id) ?? []);
}

/**
 * Who or what some words could be linked to. Without a search: items named like the words, the people already on the
 * page, then the rest of the usual picks. With `everyone`, all people are listed.
 */
export function getJournalWordItems(
  word: string,
  search: string,
  text: string,
  targets: LinkTargets,
  options: JournalLinkOptions,
  everyone = false,
): JournalPickerItem[] {
  if (search.trim()) return getJournalPickerItems(search, targets, options);
  const asPick = (people: LinkTargets['people']) =>
    people.map(
      (person): JournalPickerItem => ({
        type: 'person',
        id: person.id,
        label: person.name,
        shown: targets.labels?.get(person.id),
        icon: person.emoji,
        hint: JOURNAL_TYPE_LABELS.person,
      }),
    );
  const picks = [
    ...getJournalPickerItems(word, targets, options),
    ...asPick(getPagePeople(text, targets.people)),
    ...(everyone ? asPick(targets.people) : []),
    ...getJournalPickerItems('', targets, options),
  ];
  return [...new Map(picks.map(item => [`${item.type}/${item.id}`, item])).values()];
}
