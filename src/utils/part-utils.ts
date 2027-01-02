import {
  DEFAULT_PART_ICON,
  MEET_STEPS,
  PART_FEARS,
  PART_JOBS,
  PART_MOMENTS,
  type PartSuggestion,
  TOWARD_FEELINGS,
} from '../data/parts-guide';
import type { Part, PartDay, PartDraft, PartQuestion, PartRole, VisitDays } from '../types/part';
import { addDaysToDateString } from './date-utils';

/** How long an unanswered question rests before it is suggested again. */
const ASK_AGAIN_MS = 3 * 86_400_000;
/** Reminders to visit a part stay out of the night. */
const VISIT_FROM_HOUR = 9;
const VISIT_TO_HOUR = 20;

export function newPartDraft(id: string, now: number, values: Partial<PartDraft> = {}): PartDraft {
  return {
    step: 0,
    moment: '',
    ownMoment: '',
    sensations: [],
    toward: '',
    blocked: false,
    job: '',
    ownJob: '',
    fear: '',
    ownFear: '',
    visitDays: 3,
    ...values,
    id,
    updatedAt: now,
  };
}

/** A meeting with a part already on the map: starts at the breathing step with what it said before filled in. */
export function revisitPartDraft(id: string, part: Part, now: number): PartDraft {
  const job = part.job ?? '';
  const fear = part.fear ?? '';
  const knownJob = PART_JOBS.includes(job);
  const knownFear = PART_FEARS.some(option => option.text === fear);
  return newPartDraft(id, now, {
    partId: part.id,
    step: MEET_STEPS.indexOf('settle'),
    body: part.body,
    sensations: part.sensations,
    job: knownJob ? job : '',
    ownJob: knownJob ? '' : job,
    fear: knownFear ? fear : '',
    ownFear: knownFear ? '' : fear,
    role: part.role,
    name: part.name,
    icon: part.icon,
  });
}

/** What another part standing in front says and is called, for the feelings that are really a second part. */
export function getBlockingPart(toward: string) {
  return TOWARD_FEELINGS.find(feeling => feeling.text === toward)?.blocked;
}

/** The meeting with the part that stands in front. It was just noticed, so it starts at where it is in the body. */
export function blockingPartDraft(id: string, toward: string, now: number): PartDraft {
  const blocking = getBlockingPart(toward);
  return newPartDraft(id, now, {
    step: MEET_STEPS.indexOf('body'),
    role: 'manager',
    name: blocking?.name,
    icon: blocking?.icon,
  });
}

/** Name, icon and place on the map to suggest for the moment that was tapped. */
function getMomentSuggestion(draft: PartDraft): (PartSuggestion & { role: PartRole }) | undefined {
  return PART_MOMENTS.find(moment => moment.text === draft.moment);
}

export const getDraftRole = (draft: PartDraft): PartRole | undefined => draft.role ?? getMomentSuggestion(draft)?.role;
export const getDraftIcon = (draft: PartDraft): string =>
  draft.icon ?? getMomentSuggestion(draft)?.icon ?? DEFAULT_PART_ICON;
export const getDraftName = (draft: PartDraft): string => draft.name ?? getMomentSuggestion(draft)?.name ?? '';

/** Whether the question on screen has an answer, so Next can be pressed. */
export function isDraftStepAnswered(draft: PartDraft): boolean {
  switch (MEET_STEPS[draft.step]) {
    case 'moment':
      return !!(draft.moment || draft.ownMoment.trim());
    case 'body':
      return draft.body != null || draft.sensations.length > 0;
    case 'toward':
      return !!draft.toward;
    case 'job':
      return !!(draft.job || draft.ownJob.trim());
    case 'fear':
      return !!(draft.fear || draft.ownFear.trim());
    case 'when':
      return getDraftRole(draft) != null;
    default:
      return true;
  }
}

/** Only a meeting past its first question is worth carrying on. */
export function getOpenDraft(drafts: readonly PartDraft[]): PartDraft | undefined {
  return drafts
    .filter(draft => draft.step > 0)
    .reduce<PartDraft | undefined>(
      (newest, one) => (!newest || one.updatedAt > newest.updatedAt ? one : newest),
      undefined,
    );
}

/** When to remind: the same time of day, kept inside waking hours. */
export function getVisitAt(days: VisitDays, now: number): number | undefined {
  if (days === 0) return undefined;
  const at = new Date(now);
  at.setDate(at.getDate() + days);
  if (at.getHours() < VISIT_FROM_HOUR) at.setHours(VISIT_FROM_HOUR, 0, 0, 0);
  else if (at.getHours() >= VISIT_TO_HOUR) at.setHours(VISIT_TO_HOUR, 0, 0, 0);
  return at.getTime();
}

/**
 * The map after a meeting: the new part (or the one visited again, with its new answers), and the exile its fear
 * points to, which is only noted down.
 */
export function finishPartDraft(
  parts: readonly Part[],
  draft: PartDraft,
  ids: { part: string; exile: string },
  now: number,
): { parts: Part[]; partId: string } {
  const existing = draft.partId ? parts.find(part => part.id === draft.partId) : undefined;
  const ownFear = draft.ownFear.trim();
  const fear = ownFear || draft.fear || undefined;
  const added: Part[] = [];

  let guardsId = existing?.guardsId;
  const softer = ownFear ? undefined : PART_FEARS.find(option => option.text === draft.fear)?.exile;
  if (softer && !guardsId) {
    const known = parts.find(part => part.role === 'exile' && part.name === softer.name);
    guardsId = known?.id ?? ids.exile;
    if (!known) {
      added.push({
        id: ids.exile,
        name: softer.name,
        icon: softer.icon,
        role: 'exile',
        sensations: [],
        sits: 0,
        createdAt: now,
      });
    }
  }

  const part: Part = {
    ...existing,
    id: existing?.id ?? ids.part,
    name: getDraftName(draft).trim() || existing?.name || 'New part',
    icon: getDraftIcon(draft),
    role: getDraftRole(draft) ?? 'unknown',
    body: draft.body,
    sensations: draft.sensations,
    moment: draft.ownMoment.trim() || draft.moment || existing?.moment,
    job: draft.ownJob.trim() || draft.job || undefined,
    fear,
    guardsId,
    sits: (existing?.sits ?? 0) + 1,
    createdAt: existing?.createdAt ?? now,
    visitAt: getVisitAt(draft.visitDays, now),
    askedAt: fear ? existing?.askedAt : now,
  };
  return {
    parts: [...(existing ? parts.map(one => (one.id === part.id ? part : one)) : [...parts, part]), ...added],
    partId: part.id,
  };
}

/** Marks parts as there on a day. A feeling said earlier stays unless there is a new one. */
export function markPartDay(days: readonly PartDay[], date: string, seen: Record<string, string>): PartDay[] {
  const old = days.find(day => day.id === date);
  const parts = { ...old?.parts };
  for (const [id, feeling] of Object.entries(seen)) parts[id] = feeling || parts[id] || '';
  const day = { id: date, parts };
  return old ? days.map(one => (one.id === date ? day : one)) : [...days, day];
}

/** Whether a part showed up on each of the last `count` days, oldest first. */
export function getPartDays(days: readonly PartDay[], partId: string, today: string, count = 14): boolean[] {
  const seen = new Set(days.filter(day => partId in day.parts).map(day => day.id));
  return Array.from({ length: count }, (_, index) => seen.has(addDaysToDateString(today, index - count + 1)));
}

/** What's still open on a part's page. Exiles are never questioned. */
export function getOpenQuestions(part: Part): PartQuestion[] {
  if (part.role === 'exile') return [];
  return (['fear', 'like', 'age'] as const).filter(question => !part[question]);
}

export type PartsNextStep =
  | { kind: 'resume'; draft: PartDraft }
  | { kind: 'visit' | 'ask'; part: Part }
  | { kind: 'first' | 'firefighter' | 'manager' | 'checkin' };

/** The one small thing to do next, so the person never has to work it out. */
export function getPartsNextStep(parts: readonly Part[], drafts: readonly PartDraft[], now: number): PartsNextStep {
  const draft = getOpenDraft(drafts);
  if (draft) return { kind: 'resume', draft };
  if (parts.length === 0) return { kind: 'first' };
  const due = parts.find(part => part.role !== 'exile' && part.visitAt != null && part.visitAt <= now);
  if (due) return { kind: 'visit', part: due };
  if (!parts.some(part => part.role === 'firefighter')) return { kind: 'firefighter' };
  if (!parts.some(part => part.role === 'manager')) return { kind: 'manager' };
  const gap = parts.find(
    part => part.role !== 'exile' && !part.fear && (part.askedAt == null || now - part.askedAt > ASK_AGAIN_MS),
  );
  return gap ? { kind: 'ask', part: gap } : { kind: 'checkin' };
}

/** Without the part, and with nobody standing guard over it. */
export function removePart(parts: readonly Part[], id: string): Part[] {
  return parts
    .filter(part => part.id !== id)
    .map(part => (part.guardsId === id ? { ...part, guardsId: undefined } : part));
}

/** A check-in as lines for the Journal. */
export function formatPartsForJournal(parts: readonly Part[], seen: Record<string, string>): string {
  const lines = parts
    .filter(part => part.id in seen)
    .map(part => (seen[part.id] ? `${part.name}: a part of me feels ${seen[part.id]}.` : `${part.name} showed up.`));
  return lines.join('\n') || 'Just me right now: calm, no part in front.';
}

/** A journal page with text added as its own paragraph at the end. */
export function appendToPage(page: string | undefined, text: string): string {
  const before = page?.trimEnd();
  return before ? `${before}\n\n${text}` : text;
}
