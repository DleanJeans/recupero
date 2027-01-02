import { MEET_STEPS, PART_FEARS, PART_JOBS, PART_MOMENTS } from '../src/data/parts-guide';
import type { Part } from '../src/types/part';
import {
  appendToPage,
  blockingPartDraft,
  finishPartDraft,
  formatPartsForJournal,
  getDraftIcon,
  getDraftName,
  getOpenDraft,
  getOpenQuestions,
  getPartDays,
  getPartsNextStep,
  getVisitAt,
  isDraftStepAnswered,
  markPartDay,
  newPartDraft,
  removePart,
  revisitPartDraft,
} from '../src/utils/part-utils';
import { getPartVisitPlans, getVisitedPartId } from '../src/utils/part-visit-utils';

const NOW = new Date(2027, 0, 2, 17, 0).getTime();
const DAY = 86_400_000;
const IDS = { part: 'new', exile: 'soft' };

const part = (id: string, values: Partial<Part> = {}): Part => ({
  id,
  name: id,
  icon: '🧐',
  role: 'manager',
  sensations: [],
  sits: 1,
  createdAt: 0,
  ...values,
});

describe('meeting a part', () => {
  it('suggests a name, icon and place from the moment, and keeps a typed name', () => {
    const draft = newPartDraft('d', NOW, { moment: 'Scrolled way too long' });
    expect(getDraftName(draft)).toBe('The Scroller');
    expect(getDraftIcon(draft)).toBe('📱');
    expect(finishPartDraft([], draft, IDS, NOW).parts[0]).toMatchObject({ role: 'firefighter', sits: 1 });
    const named = finishPartDraft([], { ...draft, name: ' Thumb ' }, IDS, NOW);
    expect(named.parts[0].name).toBe('Thumb');
  });

  it('never saves a part without a name', () => {
    expect(finishPartDraft([], newPartDraft('d', NOW, { name: ' ' }), IDS, NOW).parts[0].name).toBe('New part');
  });

  it('notes the exile a tapped fear points to, once', () => {
    const draft = newPartDraft('d', NOW, { moment: 'Put something off', fear: 'I’d feel lonely' });
    const first = finishPartDraft([], draft, IDS, NOW).parts;
    expect(first.map(one => [one.id, one.role, one.guardsId])).toEqual([
      ['new', 'firefighter', 'soft'],
      ['soft', 'exile', undefined],
    ]);
    const second = finishPartDraft(first, draft, { part: 'other', exile: 'unused' }, NOW).parts;
    expect(second).toHaveLength(3);
    expect(second.find(one => one.id === 'other')?.guardsId).toBe('soft');
  });

  it('prefers own words, and guesses no exile from them', () => {
    const draft = newPartDraft('d', NOW, {
      fear: 'I’d feel lonely',
      ownFear: 'The quiet',
      job: PART_JOBS[0],
      ownJob: 'Rest',
    });
    const { parts } = finishPartDraft([], draft, IDS, NOW);
    expect(parts).toHaveLength(1);
    expect(parts[0]).toMatchObject({ fear: 'The quiet', job: 'Rest' });
  });

  it('updates a part that is visited again instead of adding one', () => {
    const old = part('a', { job: PART_JOBS[1], fear: 'Silence', like: 'Kind', guardsId: 'x', moment: 'Was late' });
    const draft = revisitPartDraft('d', old, NOW);
    expect(draft).toMatchObject({ job: PART_JOBS[1], ownJob: '', fear: '', ownFear: 'Silence' });
    expect(MEET_STEPS[draft.step]).toBe('settle');
    const { parts, partId } = finishPartDraft([part('b'), old], { ...draft, ownFear: 'Being alone' }, IDS, NOW);
    expect(partId).toBe('a');
    expect(parts).toHaveLength(2);
    expect(parts[1]).toMatchObject({ sits: 2, fear: 'Being alone', like: 'Kind', guardsId: 'x', moment: 'Was late' });
  });

  it('meets the part standing in front from its own feeling', () => {
    const draft = blockingPartDraft('d', 'Annoyed', NOW);
    expect(getDraftName(draft)).toBe('The Annoyed One');
    expect(MEET_STEPS[draft.step]).toBe('body');
  });

  it('asks for an answer before Next', () => {
    const at = (step: (typeof MEET_STEPS)[number], values = {}) =>
      isDraftStepAnswered(newPartDraft('d', NOW, { step: MEET_STEPS.indexOf(step), ...values }));
    expect(at('moment')).toBe(false);
    expect(at('moment', { ownMoment: 'x' })).toBe(true);
    expect(at('settle')).toBe(true);
    expect(at('body')).toBe(false);
    expect(at('body', { sensations: ['Hot'] })).toBe(true);
    expect(at('when')).toBe(false);
    expect(at('when', { moment: PART_MOMENTS[0].text })).toBe(true);
  });

  it('carries on the newest meeting that got past its first question', () => {
    const old = newPartDraft('old', 1, { step: 3 });
    expect(getOpenDraft([old, newPartDraft('mid', 2, { step: 2 }), newPartDraft('blank', 3)])?.id).toBe('mid');
    expect(getOpenDraft([newPartDraft('blank', 3)])).toBeUndefined();
  });
});

describe('visit reminders', () => {
  it('keeps the time of day, inside waking hours', () => {
    expect(getVisitAt(3, NOW)).toBe(new Date(2027, 0, 5, 17, 0).getTime());
    expect(getVisitAt(1, new Date(2027, 0, 2, 1, 30).getTime())).toBe(new Date(2027, 0, 3, 9, 0).getTime());
    expect(getVisitAt(1, new Date(2027, 0, 2, 23, 30).getTime())).toBe(new Date(2027, 0, 3, 20, 0).getTime());
    expect(getVisitAt(0, NOW)).toBeUndefined();
  });
});

describe('the next step', () => {
  const both = [part('m', { fear: 'x' }), part('f', { role: 'firefighter', fear: 'x' })];

  it('goes from the first part to each kind, then to gaps, then to a check-in', () => {
    expect(getPartsNextStep([], [], NOW).kind).toBe('first');
    expect(getPartsNextStep([both[0]], [], NOW).kind).toBe('firefighter');
    expect(getPartsNextStep([both[1]], [], NOW).kind).toBe('manager');
    expect(getPartsNextStep([...both, part('g')], [], NOW)).toMatchObject({ kind: 'ask', part: { id: 'g' } });
    expect(getPartsNextStep(both, [], NOW).kind).toBe('checkin');
  });

  it('offers an unfinished meeting first, and a visit that is due', () => {
    const due = [part('v', { visitAt: NOW - 1 }), ...both];
    expect(getPartsNextStep(due, [], NOW)).toMatchObject({ kind: 'visit', part: { id: 'v' } });
    expect(getPartsNextStep(due, [newPartDraft('d', 1, { step: 2 })], NOW).kind).toBe('resume');
  });

  it('rests a question that got no answer', () => {
    const asked = [...both, part('g', { askedAt: NOW - DAY })];
    expect(getPartsNextStep(asked, [], NOW).kind).toBe('checkin');
    expect(getPartsNextStep(asked, [], NOW + 3 * DAY).kind).toBe('ask');
  });

  it('never questions an exile', () => {
    expect(getOpenQuestions(part('e', { role: 'exile' }))).toEqual([]);
    expect(getOpenQuestions(part('m', { like: 'x' }))).toEqual(['fear', 'age']);
  });
});

describe('days a part showed up', () => {
  it('adds up one record per day and keeps an earlier feeling', () => {
    let days = markPartDay([], '2027-01-01', { a: 'worried' });
    days = markPartDay(days, '2027-01-01', { a: '', b: '' });
    days = markPartDay(days, '2027-01-02', { b: 'sad' });
    expect(days).toEqual([
      { id: '2027-01-01', parts: { a: 'worried', b: '' } },
      { id: '2027-01-02', parts: { b: 'sad' } },
    ]);
    expect(getPartDays(days, 'b', '2027-01-03', 4)).toEqual([false, true, true, false]);
  });
});

it('leaves nobody guarding a part that was removed', () => {
  expect(removePart([part('a', { guardsId: 'e' }), part('e', { role: 'exile' })], 'e')).toEqual([part('a')]);
});

describe('the journal', () => {
  it('writes one line per part, or that it was just me', () => {
    expect(formatPartsForJournal([part('Critic'), part('Fog'), part('Off')], { Critic: 'worried', Fog: '' })).toBe(
      'Critic: a part of me feels worried.\nFog showed up.',
    );
    expect(formatPartsForJournal([part('Critic')], {})).toContain('Just me');
  });

  it('adds to the page without touching what is there', () => {
    expect(appendToPage(undefined, 'x')).toBe('x');
    expect(appendToPage('Morning.\n', 'x')).toBe('Morning.\n\nx');
  });
});

it('has an exile for most fears, never with two icons for one name', () => {
  const icons = new Map<string, string>();
  for (const { exile } of PART_FEARS) {
    if (!exile) continue;
    expect(icons.get(exile.name) ?? exile.icon).toBe(exile.icon);
    icons.set(exile.name, exile.icon);
  }
});

describe('visit notifications', () => {
  it('plans only visits ahead, never for an exile or while hidden', () => {
    const parts = [
      part('a', { visitAt: NOW + 1 }),
      part('late', { visitAt: NOW - 1 }),
      part('e', { role: 'exile', visitAt: NOW + 1 }),
    ];
    expect(getPartVisitPlans(parts, false, NOW).map(plan => plan.partId)).toEqual(['a']);
    expect(getPartVisitPlans(parts, true, NOW)).toEqual([]);
  });

  it('opens the part only for its own notifications', () => {
    expect(getVisitedPartId({ kind: 'part-visit', partId: 'a' })).toBe('a');
    expect(getVisitedPartId({ kind: 'other', partId: 'a' })).toBeUndefined();
    expect(getVisitedPartId(null)).toBeUndefined();
  });
});
