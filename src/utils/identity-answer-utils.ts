import type { BehaviorEntry, BehaviorType, Category } from '../types/behavior';
import type { IdentityVoter } from '../types/identity';
import { type DailyTarget, getDailyTargets, makeTargetVoter } from './identity-target-utils';
import { cleanIdentityText, getDefaultVoteMode, hasTimedLogs, makeCategoryVoter } from './identity-utils';

/** Longest description that is sent: a search takes only so much. */
export const MAX_DESCRIPTION = 400;
export const MAX_IDENTITY_TEXT = 60;
const MAX_HABIT_LENGTH = 40;
const MAX_HABITS = 5;

/** What Google is asked. The labels are what `parseIdentityAnswer` looks for. No behaviour of the user is sent. */
export function getIdentityQuestion(description: string): string {
  const text = description.replace(/\s+/g, ' ').trim().slice(0, MAX_DESCRIPTION);
  return [
    `Turn this into an identity: "${text}". Answer in English, only in this format, one line each.`,
    "Identity: I'm someone who… (6 words or fewer)",
    'Or: two other ways to say it, each starting with "who", separated by /',
    'Emoji: one',
    'Do: three short habits, separated by commas',
    'Avoid: one habit to resist',
  ].join('\n');
}

/** Google's results page, where the AI Overview is. English, so the page's own words can be recognised. */
export const getIdentitySearchUrl = (description: string) =>
  `https://www.google.com/search?hl=en&q=${encodeURIComponent(getIdentityQuestion(description))}`;
/** The same question in AI Mode. */
export const getIdentityAiModeUrl = (description: string) => `${getIdentitySearchUrl(description)}&udm=50`;

export interface IdentityAnswer {
  /** What comes after "I'm someone". */
  text: string;
  others: string[];
  icon?: string;
  habits: string[];
  avoid: string[];
}

const LABEL = /(?:^|[\s•*_>–—-])(Identity|Or|Emoji|Do|Avoid)[*_]*\s*[:：][*_]*/g;
const EMOJI =
  /\p{RI}\p{RI}|\p{Extended_Pictographic}[\uFE0F\u{1F3FB}-\u{1F3FF}]*(?:\u200D\p{Extended_Pictographic}[\uFE0F\u{1F3FB}-\u{1F3FF}]*)*/u;

/** Google puts "Highlight start" and "Highlight end" around the part it highlights, for screen readers. Nobody sees
 *  them, but they are in the page's text, on lines of their own. */
const dropHighlightMarks = (page: string) =>
  page.replace(/\s*\bHighlight start\b\s*/gi, ' ').replace(/\s*\bHighlight end\b/gi, '');

/** "**I'm a person who cooks.**" → "who cooks". */
function cleanSaying(raw: string): string {
  const bare = raw.replace(/[*_"“”[\]]/g, '').replace(/\s+/g, ' ');
  const text = cleanIdentityText(bare.trim().replace(/^i(?:['’]?m| am) (?:someone|somebody|a person)\s*/i, ''));
  const said = text.replace(/^that\b/i, 'who').replace(/^(?=(?:people|others)\b)/i, 'who ');
  return said.replace(/[.,;:\s]+$/, '').slice(0, MAX_IDENTITY_TEXT);
}

/** The question is on the page too: its own example lines aren't an answer. */
const isSaying = (text: string) => /\p{L}+\s+\p{L}/u.test(text) && !/words or fewer|…$|\.\.\.$|other ways/i.test(text);

/** Reads on from "I'm someone". */
const fitsPrefix = (text: string) => /^(?:who|whose|whom)\b/i.test(text);

function splitHabits(raw: string): string[] {
  return raw
    .split(/[,;/\n•]|\s\d+[.)]\s/)
    .map(part =>
      part
        .replace(/[*_"“”[\]]/g, '')
        .replace(/^\s*(?:\d+[.)]|[-–—]|and\s)\s*/i, '')
        .replace(/[.\s]+$/, '')
        .trim(),
    )
    .filter(part => /\p{L}{2}/u.test(part) && part.length <= MAX_HABIT_LENGTH)
    .slice(0, MAX_HABITS)
    .map(part => part[0].toUpperCase() + part.slice(1));
}

/** The text up to the first line break after something was said. */
const firstLine = (text: string) => text.trim().split('\n')[0];

/** Reads the newest answer out of a whole page or a copied text. Null when there is none. */
export function parseIdentityAnswer(pageText: string): IdentityAnswer | null {
  const page = dropHighlightMarks(pageText);
  const labels = [...page.matchAll(LABEL)].map(match => ({
    name: match[1],
    start: match.index,
    end: match.index + match[0].length,
  }));
  for (let i = labels.length - 1; i >= 0; i--) {
    if (labels[i].name !== 'Identity') continue;
    const values: Record<string, string> = {};
    for (let j = i; j < labels.length && !(j > i && labels[j].name === 'Identity'); j++) {
      const { name, end } = labels[j];
      if (values[name] != null) break;
      const next = labels[j + 1];
      // The last label has the rest of the page after it
      const last = !next || name === 'Avoid';
      const value = page.slice(end, next?.start);
      values[name] = last ? firstLine(value) : value;
    }
    const said = cleanSaying(firstLine(values.Identity));
    if (!isSaying(said)) continue;
    const others = (values.Or ?? '')
      .split(/[/;\n]|,\s*(?=who\b)|\bor\b(?=\s+(?:who|i['’]m)\b)/i)
      .map(cleanSaying)
      .filter(other => isSaying(other) && fitsPrefix(other));
    const text = fitsPrefix(said) ? said : (others[0] ?? said);
    return {
      text,
      others: [...new Set(others)].filter(other => other !== text).slice(0, 3),
      icon: values.Emoji?.match(EMOJI)?.[0],
      habits: splitHabits(values.Do ?? ''),
      avoid: splitHabits(values.Avoid ?? '').slice(0, 2),
    };
  }
  return null;
}

/** Whether every line of the answer is there: while it is still being written the later ones are missing. */
export const isAnswerComplete = ({ icon, habits, avoid }: IdentityAnswer) =>
  icon != null && habits.length > 0 && avoid.length > 0;

const SKIPPED_WORDS = new Set(
  'get enough go least regularly consistently good quality a an the my your some at to for of and with in on out up more each every daily day nightly night new own healthy'.split(
    ' ',
  ),
);
/** Words that mean the same in a habit's name. */
const SAME_WORDS: Record<string, string> = {
  buy: 'shop',
  exercis: 'workout',
  train: 'workout',
  gym: 'workout',
  stroll: 'walk',
  tidy: 'clean',
  jog: 'run',
  takeout: 'food',
  takeaway: 'food',
  calori: 'calory',
};

function stem(word: string): string {
  let base = word;
  if (/ies$/.test(base) && base.length > 4) base = `${base.slice(0, -3)}y`;
  else if (/[^s]s$/.test(base) && base.length > 3) base = base.slice(0, -1);
  if (/ing$/.test(base) && base.length > 5) base = base.slice(0, -3).replace(/([^aeiouls])\1$/, '$1');
  base = base.replace(/e$/, '');
  return SAME_WORDS[base] ?? base;
}

function getNameWords(name: string): Set<string> {
  const plain = name.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();
  const joined = plain.replace(/\bwork(ing)? out\b/g, 'workout');
  return new Set((joined.match(/[\p{L}\p{N}]+/gu) ?? []).filter(word => !SKIPPED_WORDS.has(word)).map(stem));
}

/** How alike two names are, 0..1: 1 when they say the same words. */
function getLikeness(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  const shared = [...a].filter(word => b.has(word)).length;
  return (2 * shared) / (a.size + b.size);
}

/** Two words out of three: "cook a meal" is "Cook", but "drink water" isn't "Drink milk". */
const MIN_LIKENESS = 0.66;

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};
const LENGTH =
  /\b(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten)\s*\+?(?:\s*(?:-|–|—|to|or)\s*(?:\d+(?:\.\d+)?|more))?\s*\+?[\s-]*(?:plus\s+)?(hours?|hrs?|h|minutes?|mins?|m)\b\+?/i;

/** "Sleep 7+ hours" → "Sleep", at least 420 minutes; of "7-8 hours" the 7 counts. "Under 2 hours" is no minimum. */
export function splitHabitLength(habit: string): { name: string; minMinutes?: number } {
  const match = habit.match(LENGTH);
  if (!match || LIMIT.test(habit)) return { name: habit };
  const amount = NUMBER_WORDS[match[1].toLowerCase()] ?? Number(match[1]);
  const minMinutes = Math.round(amount * (/^h/i.test(match[2]) ? 60 : 1));
  const name = habit.replace(match[0], ' ').replace(/\s+/g, ' ').trim();
  return minMinutes > 0 && name ? { name, minMinutes } : { name: habit };
}

/** Keeping under something isn't reaching a target. */
const LIMIT = /\b(?:under|less|below|max|maximum|limit|most|within|only|up to|no more)\b/i;
/** "150g", "2 litres", "10,000", "1.6 g" */
const AMOUNT = /\b\d[\d.,]*\+?\s*(?:g|grams?|mg|ml|l|lit(?:er|re)s?|oz|cups?|glasses)?\b\+?/gi;
const TARGET_WORDS = /\b(?:targets?|goals?|hit|reach|meet|enough|intake|quota)\b/gi;

/** The daily target a habit is about: "hit protein target" and "eat 150g of protein" are Protein. The amount is the
 *  user's own, whatever Google says. */
function findHabitTarget(
  habit: string,
  targets: readonly DailyTarget[],
  behaviors: readonly BehaviorEntry[],
): DailyTarget | undefined {
  const bare = habit.replace(AMOUNT, ' ').replace(TARGET_WORDS, ' ');
  if (bare === habit || LIMIT.test(habit)) return undefined;
  const words = getNameWords(bare);
  const countLogs = ({ category, field }: DailyTarget) =>
    behaviors
      .filter(({ categoryId }) => categoryId === category.id)
      .reduce((sum, { logs }) => sum + logs.filter(({ metadata }) => metadata?.[field.key] != null).length, 0);
  return targets
    .map(target => ({ target, likeness: getLikeness(words, getNameWords(target.field.label)) }))
    .filter(({ likeness }) => likeness >= MIN_LIKENESS)
    .sort((a, b) => b.likeness - a.likeness || countLogs(b.target) - countLogs(a.target))[0]?.target;
}

/** A habit Google suggested that no behaviour matches. It is made with the identity when `on`. */
export interface SuggestedHabit {
  name: string;
  type: BehaviorType;
  on: boolean;
}

/** Finds the user's own behaviours, categories and daily targets for the habits in an answer. Ones to avoid vote by being resisted. */
export function matchHabits(
  { habits, avoid }: Pick<IdentityAnswer, 'habits' | 'avoid'>,
  behaviors: readonly BehaviorEntry[],
  categories: readonly Category[] = [],
): { voters: IdentityVoter[]; suggested: SuggestedHabit[] } {
  const named = behaviors
    .filter(behavior => behavior.archivedAt == null)
    .map(behavior => ({ behavior, words: getNameWords(behavior.name) }));
  const voters: IdentityVoter[] = [];
  const suggested: SuggestedHabit[] = [];
  const targets = getDailyTargets(categories);
  const add = (name: string, resist: boolean) => {
    const target = resist ? undefined : findHabitTarget(name, targets, behaviors);
    if (target) {
      const voter = makeTargetVoter(target.category.id, target.field.key);
      if (voters.every(({ behaviorId }) => behaviorId !== voter.behaviorId)) voters.push(voter);
      return;
    }
    const { name: bare, minMinutes } = splitHabitLength(name);
    const words = getNameWords(bare);
    const [best] = named
      .filter(({ behavior }) => resist || behavior.type !== 'undesirable')
      .map(item => ({ ...item, likeness: getLikeness(words, item.words) }))
      .filter(({ likeness }) => likeness >= MIN_LIKENESS)
      .sort((a, b) => b.likeness - a.likeness || b.behavior.logs.length - a.behavior.logs.length);
    // "Exercise" with no behaviour of that name, but a category: all of it
    const category =
      best || resist ? undefined : categories.find(item => getLikeness(words, getNameWords(item.name)) === 1);
    const members = category ? behaviors.filter(({ categoryId }) => categoryId === category.id) : [];
    if (category && members.length > 0) {
      const voter = makeCategoryVoter(category.id, behaviors);
      if (minMinutes && members.some(hasTimedLogs)) voter.minMinutes = minMinutes;
      if (voters.every(({ behaviorId }) => behaviorId !== voter.behaviorId)) voters.push(voter);
      return;
    }
    if (!best) {
      if (!suggested.some(item => item.name === name)) {
        suggested.push({ name, type: resist ? 'undesirable' : 'desirable', on: false });
      }
      return;
    }
    if (voters.some(voter => voter.behaviorId === best.behavior.id)) return;
    const voter: IdentityVoter = {
      behaviorId: best.behavior.id,
      mode: resist ? 'urge' : getDefaultVoteMode(best.behavior),
    };
    // Logs without a length would never be long enough
    if (!resist && minMinutes && hasTimedLogs(best.behavior)) voter.minMinutes = minMinutes;
    voters.push(voter);
  };
  for (const name of habits) add(name, false);
  for (const name of avoid) add(name, true);
  return { voters, suggested };
}
