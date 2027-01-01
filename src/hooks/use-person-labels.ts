import { usePeopleStore } from '../store/people-store';
import type { Person } from '../types/person';
import { getPersonLabels } from '../utils/person-label-utils';

/** What to call someone on screen: their name, with their partner's after it when two people share that name. */
export function usePersonLabel(): (person: Pick<Person, 'id' | 'name'>) => string {
  const labels = usePeopleStore(state => getPersonLabels(state.people, state.ties));
  return person => labels.get(person.id) ?? person.name;
}
