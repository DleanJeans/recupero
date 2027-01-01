import { useMemo } from 'react';
import { useBehaviorStore } from '../store/behavior-store';
import { useNameTrackingStore } from '../store/name-tracking-store';
import { usePeopleStore } from '../store/people-store';
import type { NameTarget } from '../types/name-tracking';
import {
  buildNameRows,
  getProjectBehaviors,
  type NameRow,
  resolveChat,
  resolveSub,
} from '../utils/name-tracking-utils';
import { getPersonLabels } from '../utils/person-label-utils';
import { useNameSessions } from './use-name-sessions';

/** A name with what it is matched to now, by hand or by itself. */
export interface MatchedNameRow extends NameRow {
  target?: NameTarget;
  /** The person's or sub-behavior's name, "Group" or "Ignored". */
  matchLabel?: string;
}

/** Every name seen in the last week and every match, for the Names screen. */
export function useNameRows() {
  const { sessions, reload } = useNameSessions();
  const links = useNameTrackingStore(state => state.links);
  const ignored = useNameTrackingStore(state => state.ignored);
  const people = usePeopleStore(state => state.people);
  const labels = usePeopleStore(state => getPersonLabels(state.people, state.ties));
  const behaviors = useBehaviorStore(state => state.behaviors);

  const rows = useMemo(() => {
    const all = [...links, ...ignored];
    const seen = sessions ?? [];
    const chats = buildNameRows('chat', seen, all).map((row): MatchedNameRow => {
      const target = resolveChat(row.name, row.group, all, people);
      if (!target) return row;
      const person = target.type === 'person' ? people.find(item => item.id === target.personId) : undefined;
      const name = person && (labels.get(person.id) ?? person.name);
      return { ...row, target, matchLabel: name ?? (target.type === 'ignored' ? 'Ignored' : 'Group') };
    });
    const tracking = getProjectBehaviors(behaviors);
    const projects = buildNameRows('project', seen, all).map((row): MatchedNameRow => {
      if (ignored.some(link => link.id === row.id)) {
        return { ...row, target: { type: 'ignored' }, matchLabel: 'Ignored' };
      }
      const subs = tracking.flatMap(behavior => resolveSub(behavior, row.name, all) ?? []);
      if (subs.length === 0) return row;
      return { ...row, target: { type: 'sub', subIds: subs.map(sub => sub.id) }, matchLabel: subs[0].name };
    });
    return { people: chats, projects };
  }, [sessions, links, ignored, people, labels, behaviors]);

  return { ...rows, sessions, reload };
}
