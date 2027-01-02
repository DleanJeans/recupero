import type { TieDraft } from '../store/people-store';
import type { PersonContact, PersonTie, TieKind } from '../types/person';
import { getFillingTies } from './missing-relatives';
import {
  countRecentTalks,
  findTie,
  findTies,
  getTalkStrength,
  INVERSE_RELATIONS,
  ME_ID,
  type MissingSpot,
  type RelationChoice,
  relationTo,
  replacesRelation,
} from './people-map-utils';

/** A tie as one of its two people sees it: what the other is to them, and how they get along. */
export interface TieForm {
  relation: RelationChoice;
  /** How the viewer feels about the other. */
  feeling: number;
  /** How the other feels about the viewer, only when it differs. */
  feelingBack?: number;
  strength: number;
  strengthByHand: boolean;
}

export function formFromTie(tie: PersonTie, viewerId: string): TieForm {
  const flipped = tie.aId !== viewerId && tie.feelingBack != null;
  return {
    relation: relationTo(tie, viewerId),
    feeling: flipped ? (tie.feelingBack as number) : tie.feeling,
    feelingBack: flipped ? tie.feeling : tie.feelingBack,
    strength: tie.strength,
    strengthByHand: !!tie.strengthByHand,
  };
}

/** The tie to save for what `otherId` is to `viewerId`. A tie with you follows how often you talk unless set by hand. */
export function buildTie(
  viewerId: string,
  otherId: string,
  form: TieForm,
  contacts: PersonContact[],
  now: number,
): TieDraft {
  const oneWay = (Object.keys(INVERSE_RELATIONS) as TieKind[]).find(kind => INVERSE_RELATIONS[kind] === form.relation);
  const kind = oneWay ?? (form.relation as TieKind);
  // "Parent" says the other is the viewer's parent, so they are the tie's A; "Child" puts the viewer there
  const viewerFirst = !(kind === form.relation && INVERSE_RELATIONS[kind]);
  const split = form.feelingBack != null;
  const withMe = viewerId === ME_ID || otherId === ME_ID;
  const talks = () => countRecentTalks(viewerId === ME_ID ? otherId : viewerId, contacts, now);
  return {
    aId: viewerFirst ? viewerId : otherId,
    bId: viewerFirst ? otherId : viewerId,
    kind,
    feeling: !viewerFirst && split ? (form.feelingBack as number) : form.feeling,
    feelingBack: split ? (viewerFirst ? form.feelingBack : form.feeling) : undefined,
    strength: withMe && !form.strengthByHand ? getTalkStrength(talks()) : form.strength,
    strengthByHand: withMe ? form.strengthByHand : undefined,
  };
}

// ── Adding several people at once ──

/** What was picked for everyone being added. Anything left out keeps the default, or what their tie already says. */
export interface TieChoices {
  feeling?: number;
  split?: boolean;
  feelingBack?: number;
  /** 1 to 3, or 0 to follow how often you talk. */
  strength?: number;
}

export const NEW_TIE: Omit<TieForm, 'relation'> = { feeling: 1, strength: 2, strengthByHand: false };

function applyChoices(base: Omit<TieForm, 'relation'>, relation: RelationChoice, choices: TieChoices): TieForm {
  const feeling = choices.feeling ?? base.feeling;
  const split = choices.split ?? base.feelingBack != null;
  return {
    relation,
    feeling,
    feelingBack: split ? (choices.feelingBack ?? base.feelingBack ?? feeling) : undefined,
    strength: choices.strength ? choices.strength : base.strength,
    strengthByHand: choices.strength == null ? base.strengthByHand : choices.strength > 0,
  };
}

/** A tie that follows from the one being added, such as a new sibling also being your parents' child. */
export interface ImpliedTie {
  id: string;
  label: string;
  /** Ticked unless there is a choice to make, such as which side of the family. */
  checked: boolean;
  pairs: (otherId: string) => { aId: string; bId: string; kind: TieKind }[];
}

export function getImpliedTies(
  anchorId: string,
  relation: RelationChoice,
  ties: PersonTie[],
  nameOf: (id: string) => string,
): ImpliedTie[] {
  const from = (id: string, kind: TieKind) => ties.filter(tie => tie.kind === kind && tie.bId === id).map(t => t.aId);
  const to = (id: string, kind: TieKind) => ties.filter(tie => tie.kind === kind && tie.aId === id).map(t => t.bId);
  const either = (id: string, kind: TieKind) => [...from(id, kind), ...to(id, kind)];
  const unique = (ids: string[], not: string) => [...new Set(ids)].filter(id => id !== not);
  const parentsOf = (id: string) => unique(from(id, 'parent'), id);
  const childrenOf = (id: string) => unique(to(id, 'parent'), id);
  const siblingsOf = (id: string) =>
    unique([...either(id, 'sibling'), ...parentsOf(id).flatMap(parent => to(parent, 'parent'))], id);

  const exesOf = (id: string) => unique(either(id, 'ex-partner'), id);
  const partnersOf = (id: string) => unique(either(id, 'partner'), id);
  const hasBothParents = (id: string) => parentsOf(id).length >= 2;

  const possessive = (id: string) => (id === ME_ID ? 'your' : `${nameOf(id)}'s`);
  const names = (ids: string[]) => {
    const all = ids.map(possessive);
    return all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}`;
  };
  const together = (ids: string[], word: string, pair: (id: string, other: string) => [string, string]) =>
    ids.length
      ? [
          {
            id: `${word}:${ids.join('+')}`,
            label: `Also ${names(ids)} ${word}`,
            checked: true,
            pairs: (other: string) =>
              ids.map(id => {
                const [aId, bId] = pair(id, other);
                return { aId, bId, kind: 'parent' as const };
              }),
          },
        ]
      : [];
  const oneEach = (
    ids: string[],
    word: string,
    pair: (id: string, other: string) => [string, string, TieKind],
    checked = ids.length === 1,
  ) =>
    ids.map(id => ({
      id: `${word}:${id}`,
      label: `Also ${possessive(id)} ${word}`,
      checked,
      pairs: (other: string) => {
        const [aId, bId, kind] = pair(id, other);
        return [{ aId, bId, kind }];
      },
    }));

  switch (relation) {
    case 'sibling': {
      const parents = parentsOf(anchorId);
      // Parents who split up may have had children apart: one box each
      if (parents.some(parent => exesOf(parent).some(ex => parents.includes(ex))))
        return oneEach(parents, 'child', (parent, other) => [parent, other, 'parent'], true);
      return together(parents, 'child', (parent, other) => [parent, other]);
    }
    case 'step-sibling': {
      const parents = parentsOf(anchorId);
      const stepParents = unique(parents.flatMap(partnersOf), anchorId).filter(id => !parents.includes(id));
      return oneEach(stepParents, 'child', (parent, other) => [parent, other, 'parent']);
    }
    case 'parent':
      // A half-brother with both his parents already there doesn't get a third
      return together(
        siblingsOf(anchorId).filter(id => !hasBothParents(id)),
        'parent',
        (sibling, other) => [other, sibling],
      );
    case 'child':
      return oneEach(unique([...partnersOf(anchorId), ...exesOf(anchorId)], anchorId), 'child', (partner, other) => [
        partner,
        other,
        'parent',
      ]);
    case 'grandparent':
      return oneEach(parentsOf(anchorId), 'parent', (parent, other) => [other, parent, 'parent']);
    case 'grandchild':
      return oneEach(childrenOf(anchorId), 'child', (child, other) => [child, other, 'parent']);
    case 'aunt-uncle':
      return oneEach(parentsOf(anchorId), 'sibling', (parent, other) => [other, parent, 'sibling']);
    case 'niece-nephew':
      return oneEach(siblingsOf(anchorId), 'child', (sibling, other) => [sibling, other, 'parent']);
    case 'cousin':
      return oneEach(
        unique([...from(anchorId, 'aunt-uncle'), ...parentsOf(anchorId).flatMap(siblingsOf)], anchorId),
        'child',
        (aunt, other) => [aunt, other, 'parent'],
      );
    default:
      return [];
  }
}

/** Ticked as picked, else by default, but not by default when changing someone already linked. */
export function isImpliedOn(implied: ImpliedTie, picked: Record<string, boolean>, anyLinked: boolean): boolean {
  return picked[implied.id] ?? (implied.checked && !anyLinked);
}

interface PlanInput {
  anchorId: string;
  otherIds: string[];
  relation: RelationChoice;
  choices: TieChoices;
  implied: ImpliedTie[];
  ties: PersonTie[];
  contacts: PersonContact[];
  now: number;
}

/**
 * The ties to add and change so that everyone picked is `relation` to the anchor, plus the implied ones ticked. A
 * tie already there stays and a new relation goes beside it, except that Ex-partner takes the place of Partner, and
 * Step sibling of Sibling, or the other way round.
 */
export function planTies({ anchorId, otherIds, relation, choices, implied, ties, contacts, now }: PlanInput) {
  const adds: TieDraft[] = [];
  const updates: { id: string; draft: TieDraft }[] = [];
  for (const otherId of otherIds) {
    const linked = findTies(ties, anchorId, otherId);
    const existing =
      linked.find(tie => relationTo(tie, anchorId) === relation) ??
      linked.find(tie => replacesRelation(relation, relationTo(tie, anchorId)));
    // How they get along is already known from their other tie
    const known = existing ?? linked[0];
    const base = known ? formFromTie(known, anchorId) : NEW_TIE;
    const draft = buildTie(anchorId, otherId, applyChoices(base, relation, choices), contacts, now);
    if (existing) updates.push({ id: existing.id, draft });
    else adds.push(draft);
  }
  // Implied ties never replace one already there, and nobody ends up with a third parent
  const all: { aId: string; bId: string; kind: TieKind }[] = [
    ...ties.filter(tie => !updates.some(update => update.id === tie.id)),
    ...adds,
    ...updates.map(update => update.draft),
  ];
  for (const otherId of otherIds) {
    for (const { aId, bId, kind } of implied.flatMap(item => item.pairs(otherId))) {
      const linked = all.some(t => (t.aId === aId && t.bId === bId) || (t.aId === bId && t.bId === aId));
      const full = kind === 'parent' && all.filter(t => t.kind === 'parent' && t.bId === bId).length >= 2;
      if (aId === bId || linked || full) continue;
      // Nothing was said about how these two get along, so their line starts grey
      const draft = buildTie(
        bId,
        aId,
        { relation: kind, feeling: 0, strength: 2, strengthByHand: false },
        contacts,
        now,
      );
      adds.push(draft);
      all.push(draft);
    }
  }
  return { adds, updates };
}

/** The ties to save when someone is added in the place of a dashed person on the family tree. */
export function planFilling(
  { relatives, person }: MissingSpot,
  personId: string,
  ties: PersonTie[],
  contacts: PersonContact[],
  now: number,
) {
  const plans = getFillingTies(relatives, person.id, personId).map(({ parentId, childId }) =>
    planTies({
      anchorId: childId,
      otherIds: [parentId],
      relation: 'parent',
      // Nothing was said about how these two get along, so their line starts grey
      choices: findTie(ties, parentId, childId) ? {} : { feeling: 0 },
      implied: [],
      ties,
      contacts,
      now,
    }),
  );
  return { adds: plans.flatMap(plan => plan.adds), updates: plans.flatMap(plan => plan.updates) };
}

// ── Finding people by name ──

/** Lower case without accents, so "hieu" finds "Hiếu" and "dao" finds "Đào". */
export function foldName(name: string): string {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().trim();
}

/**
 * Whether the search finds them, by their name, a nickname or the name they go by on an app. "ha tuan" finds
 * "Hà (Tuấn)", but "tuan" alone doesn't.
 */
export function matchesName(
  person: { name: string; label?: string; nicknames?: string; socials?: { name: string }[] },
  query: string,
): boolean {
  const wanted = foldName(query);
  const plain = (text: string) => text.replace(/[()]/g, '');
  if (person.label && foldName(plain(person.label)).startsWith(plain(wanted))) return true;
  const names = [person.name, person.nicknames ?? '', ...(person.socials ?? []).map(social => social.name)];
  return names.some(name => foldName(name).includes(wanted));
}

/** The same name, accents included: "Hà" and "Hạ" are two people. */
export function isSameName(a: string, b: string): boolean {
  const plain = (name: string) => name.normalize('NFC').trim().toLowerCase();
  return plain(a) === plain(b);
}

export interface SearchPerson {
  id: string;
  /** The saved name: what a typed one is compared with. */
  name: string;
  /** What shows, when it is more than the name: "Hà (Tuấn)". */
  label?: string;
  emoji: string;
  nicknames?: string;
}

/** Who to offer for what is typed: names starting with it first, then people not linked to the anchor yet. */
export function searchPeople(candidates: SearchPerson[], query: string, isLinked: (id: string) => boolean) {
  const wanted = foldName(query);
  const starts = (person: SearchPerson) => !!wanted && foldName(person.name).startsWith(wanted);
  return candidates
    .filter(person => !wanted || matchesName(person, query))
    .sort((a, b) => Number(starts(b)) - Number(starts(a)) || Number(isLinked(a.id)) - Number(isLinked(b.id)));
}

/**
 * Who Enter picks in the wide screen's people list: that name, else the first hit. Of two with that name, one who
 * isn't picked yet. None means it is a new person.
 */
export function pickOnEnter(
  candidates: SearchPerson[],
  query: string,
  isPicked: (id: string) => boolean = () => false,
): SearchPerson | undefined {
  if (!query.trim()) return undefined;
  const named = candidates.filter(person => isSameName(person.name, query));
  return named.find(person => !isPicked(person.id)) ?? named[0] ?? searchPeople(candidates, query, () => false)[0];
}

/**
 * Whether a typed name can be added. "another" when someone already has it: then it takes a tap, never Enter, so
 * nobody is added twice by accident.
 */
export function getNewNameKind(name: string, takenNames: string[]): 'new' | 'another' | undefined {
  if (!name.trim() || isSameName(name, 'You')) return undefined;
  return takenNames.some(taken => isSameName(taken, name)) ? 'another' : 'new';
}

/** The relations by generation, for the wide screen. */
export const RELATION_ROWS: { title: string; relations: RelationChoice[] }[] = [
  { title: 'Older', relations: ['grandparent', 'parent', 'aunt-uncle'] },
  { title: 'Same age', relations: ['partner', 'ex-partner', 'sibling', 'step-sibling', 'cousin'] },
  { title: 'Younger', relations: ['child', 'niece-nephew', 'grandchild'] },
  { title: 'Other', relations: ['in-law', 'relative', 'friend', 'other'] },
];

// ── Your own ties, set from someone's form ──

/** What was picked on the form and not saved yet. */
export interface MyTieEdit {
  /** Everything they are to you. Left out while it stays as it was. */
  relations?: RelationChoice[];
  choices: TieChoices;
  implied: Record<string, boolean>;
}

export const NO_TIE_EDIT: MyTieEdit = { choices: {}, implied: {} };

/** What they are to you now. */
export function getMyRelations(personId: string, ties: PersonTie[]): RelationChoice[] {
  return findTies(ties, ME_ID, personId).map(tie => relationTo(tie, ME_ID));
}

/** Picks or unpicks one relation. Picking Ex-partner unpicks Partner. Back to how it was counts as untouched. */
export function toggleRelation(edit: MyTieEdit, current: RelationChoice[], relation: RelationChoice): MyTieEdit {
  const wanted = edit.relations ?? current;
  const next = wanted.includes(relation)
    ? wanted.filter(item => item !== relation)
    : [...wanted.filter(item => !replacesRelation(relation, item)), relation];
  const same = next.length === current.length && next.every(item => current.includes(item));
  return { ...edit, relations: same ? undefined : next, implied: {} };
}

/** The ties to add, change and remove when the form is saved. Nothing when nothing about them was touched. */
export function planMyTie(
  personId: string,
  edit: MyTieEdit,
  ties: PersonTie[],
  contacts: PersonContact[],
  now: number,
  nameOf: (id: string) => string,
) {
  const linked = findTies(ties, ME_ID, personId);
  const current = getMyRelations(personId, ties);
  const wanted = edit.relations ?? current;
  const unwanted = linked.filter(tie => !wanted.includes(relationTo(tie, ME_ID))).map(tie => tie.id);
  const adds: TieDraft[] = [];
  const updates: { id: string; draft: TieDraft }[] = [];
  let all = ties;
  for (const relation of wanted.filter(item => !current.includes(item))) {
    const implied = getImpliedTies(ME_ID, relation, all, nameOf).filter(item =>
      isImpliedOn(item, edit.implied, linked.length > 0),
    );
    const plan = planTies({
      anchorId: ME_ID,
      otherIds: [personId],
      relation,
      choices: edit.choices,
      implied,
      ties: all,
      contacts,
      now,
    });
    adds.push(...plan.adds);
    // Partner that became Ex-partner
    updates.push(...plan.updates);
    const changed = all.map(tie => ({ ...tie, ...plan.updates.find(update => update.id === tie.id)?.draft }));
    all = [...changed, ...plan.adds.map((draft, i) => ({ ...draft, id: `${relation}-${i}`, createdAt: now }))];
  }
  const isChanged = (tieId: string) => updates.some(update => update.id === tieId);
  const removes = unwanted.filter(tieId => !isChanged(tieId));
  // How you get along belongs to the pair, so changing one kept tie changes them all
  const kept = linked.find(tie => !removes.includes(tie.id) && !isChanged(tie.id));
  if (kept && Object.keys(edit.choices).length) {
    const plan = planTies({
      anchorId: ME_ID,
      otherIds: [personId],
      relation: relationTo(kept, ME_ID),
      choices: edit.choices,
      implied: [],
      ties,
      contacts,
      now,
    });
    updates.push(...plan.updates);
  }
  return { adds, updates, removes };
}
