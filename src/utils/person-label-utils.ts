import type { Person, PersonTie } from '../types/person';
import { isSameName } from './add-ties-utils';
import { ME_ID } from './people-map-utils';

/** What to call each person on screen, by id. Only people who need more than their name are in it. */
export type PersonLabels = ReadonlyMap<string, string>;

type Named = Pick<Person, 'id' | 'name'>;

/** "Hà (Tuấn)" for people who share a name and have a partner, going by their Partner ties. The saved name stays. */
export function buildPersonLabels(people: readonly Named[], ties: readonly PersonTie[]): PersonLabels {
  const labels = new Map<string, string>();
  const nameOf = new Map(people.map(person => [person.id, person.name]));
  for (const person of people) {
    if (!people.some(other => other.id !== person.id && isSameName(other.name, person.name))) continue;
    const partners = ties
      .filter(tie => tie.kind === 'partner' && (tie.aId === person.id || tie.bId === person.id))
      .map(tie => (tie.aId === person.id ? tie.bId : tie.aId))
      .map(id => (id === ME_ID ? 'your partner' : nameOf.get(id)))
      .filter(name => name != null);
    if (partners.length) labels.set(person.id, `${person.name} (${[...new Set(partners)].join(', ')})`);
  }
  return labels;
}

let last: { people: readonly Named[]; ties: readonly PersonTie[]; labels: PersonLabels } | undefined;

/** The same, kept until the people or ties change, so every row can ask for it. */
export function getPersonLabels(people: readonly Named[], ties: readonly PersonTie[]): PersonLabels {
  if (last?.people !== people || last.ties !== ties) last = { people, ties, labels: buildPersonLabels(people, ties) };
  return last.labels;
}

/** The size that keeps "Hà (Tuấn)" on one line under someone on the map. */
export function getMapLabelSize(label: string): number {
  return Math.max(8.5, Math.min(12, (12 * 15) / label.length));
}
