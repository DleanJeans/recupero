import type { BodySpot, PartQuestion, PartRole, VisitDays } from '../types/part';
import { Colors } from '../utils/colors';

/**
 * Words of the Parts screens (REC-196). The questions follow the six steps of Internal Family Systems (find, focus,
 * flesh out, feel toward, befriend, fear), written in our own words: never paste text from an IFS book here.
 */

export const SELF_COLOR = Colors.energy;

export interface PartRoleInfo {
  label: string;
  plural: string;
  /** Under the plural on the map. */
  hint: string;
  /** On the "How it works" sheet. */
  about: string;
  icon: 'shield-checkmark' | 'flame' | 'lock-closed' | 'help-circle';
  color: string;
}

export const PART_ROLES: Record<PartRole, PartRoleInfo> = {
  manager: {
    label: 'Manager',
    plural: 'Managers',
    hint: 'plan ahead',
    about: 'Work ahead so nothing goes wrong: planning, pleasing, criticizing.',
    icon: 'shield-checkmark',
    color: Colors.cue.location,
  },
  firefighter: {
    label: 'Firefighter',
    plural: 'Firefighters',
    hint: 'jump in when it hurts',
    about: 'Jump in once it hurts: scrolling, snacking, snapping, going blank.',
    icon: 'flame',
    color: Colors.cue.body,
  },
  exile: {
    label: 'Exile',
    plural: 'Exiles',
    hint: 'hurt parts, kept safe',
    about: 'Young, hurt parts. The other two work hard to keep them out of sight.',
    icon: 'lock-closed',
    color: Colors.cue.mood,
  },
  unknown: {
    label: 'Not sure yet',
    plural: 'Not sure yet',
    hint: '',
    about: '',
    icon: 'help-circle',
    color: '#9a9a9a',
  },
};

export const PARTS_INTRO =
  'One part of you wants to sleep. Another wants to keep scrolling. And there’s you, who notices both. This map is for getting to know them.';

export interface PartSuggestion {
  name: string;
  icon: string;
}

/** Things people do without really wanting to, and the part that is often behind them. */
export const PART_MOMENTS: ReadonlyArray<PartSuggestion & { text: string; role: PartRole }> = [
  { text: 'Scrolled way too long', role: 'firefighter', name: 'The Scroller', icon: '📱' },
  { text: 'Put something off', role: 'firefighter', name: 'The Delayer', icon: '🐢' },
  { text: 'Was hard on myself', role: 'manager', name: 'Inner Critic', icon: '🧐' },
  { text: 'Snapped at someone', role: 'firefighter', name: 'The Snapper', icon: '🐊' },
  { text: 'Said yes, meant no', role: 'manager', name: 'The Pleaser', icon: '🤝' },
  { text: 'Planned too much', role: 'manager', name: 'The Planner', icon: '🗂️' },
  { text: 'Ate to feel better', role: 'firefighter', name: 'The Snacker', icon: '🍪' },
  { text: 'Worried in circles', role: 'manager', name: 'The Worrier', icon: '🌀' },
  { text: 'Went blank', role: 'firefighter', name: 'The Fog', icon: '🌫️' },
  { text: 'Worked too late', role: 'manager', name: 'The Worker', icon: '🐝' },
];

export const BODY_SPOTS: ReadonlyArray<{ id: BodySpot; label: string; x: number; y: number }> = [
  // x and y on the body picture, which is BODY_WIDTH by BODY_HEIGHT
  { id: 'head', label: 'Head', x: 100, y: 32 },
  { id: 'throat', label: 'Throat', x: 100, y: 76 },
  { id: 'shoulders', label: 'Shoulders', x: 62, y: 98 },
  { id: 'chest', label: 'Chest', x: 106, y: 122 },
  { id: 'stomach', label: 'Stomach', x: 100, y: 180 },
  { id: 'hands', label: 'Hands', x: 38, y: 232 },
  { id: 'legs', label: 'Legs', x: 82, y: 330 },
];
export const BODY_WIDTH = 200;
export const BODY_HEIGHT = 440;

export const SENSATIONS = ['Tight', 'Heavy', 'Restless', 'Empty', 'Hot', 'Numb'];

/**
 * How the person may feel toward a part. With `blocked`, the feeling is another part standing in front: what it says,
 * and who to meet first if it won't give some room.
 */
export const TOWARD_FEELINGS: ReadonlyArray<{ text: string; blocked?: PartSuggestion & { says: string } }> = [
  { text: 'Curious' },
  { text: 'Annoyed', blocked: { says: '“It annoys me.”', name: 'The Annoyed One', icon: '🦔' } },
  { text: 'Calm' },
  { text: 'Ashamed of it', blocked: { says: '“I’m ashamed of it.”', name: 'The Ashamed One', icon: '🙈' } },
  { text: 'Warm' },
  { text: 'Afraid of it', blocked: { says: '“It scares me.”', name: 'The Scared One', icon: '🐣' } },
  { text: 'Sorry for it' },
  { text: 'I want it gone', blocked: { says: '“I want it gone.”', name: 'The Bouncer', icon: '🛡️' } },
];

export const PART_JOBS = [
  'Give me a break',
  'Make a bad feeling stop',
  'Keep me from failing',
  'Keep people happy with me',
  'Keep me from being judged',
  'Keep me in control',
  'Stand up for me',
];

/** What a part may be afraid of, and the softer part that fear often points to. */
export const PART_FEARS: ReadonlyArray<{ text: string; exile?: PartSuggestion }> = [
  { text: 'I’d fail and people would see', exile: { name: 'Not enough', icon: '🌱' } },
  { text: 'I’d feel how sad I am', exile: { name: 'The sad one', icon: '🌧️' } },
  { text: 'I’d feel lonely', exile: { name: 'The lonely one', icon: '🧸' } },
  { text: 'I’d feel not good enough', exile: { name: 'Not enough', icon: '🌱' } },
  { text: 'I’d be rejected', exile: { name: 'Left out', icon: '🪁' } },
  { text: 'Everything would fall apart', exile: { name: 'The small scared one', icon: '🐣' } },
  { text: 'I’d never get any rest' },
];

export const PART_QUESTIONS: Record<PartQuestion, { question: string; hint: (name: string) => string }> = {
  fear: {
    question: 'What is it afraid would happen if it stopped?',
    hint: name => `Ask ${name}, then wait a moment.`,
  },
  like: {
    question: 'What do you appreciate about it?',
    hint: () => 'Only if you can mean it. Otherwise come back another day.',
  },
  age: {
    question: 'How old does it think you are?',
    hint: name => `Ask ${name}, then wait a moment. Parts often think you’re still a kid. If so, tell it your age now.`,
  },
};

export const PART_FEELINGS = ['worried', 'tired', 'angry', 'sad', 'restless', 'okay'];

export const VISIT_OPTIONS: ReadonlyArray<{ days: VisitDays; label: string }> = [
  { days: 1, label: 'Tomorrow' },
  { days: 3, label: '3 days' },
  { days: 7, label: 'Next week' },
  { days: 0, label: 'No reminder' },
];

export const DEFAULT_PART_ICON = '🛡️';
export const DEFAULT_EXILE_ICON = '🌱';

/** The questions of "Meet a part", in order. */
export const MEET_STEPS = ['moment', 'settle', 'body', 'toward', 'job', 'fear', 'when', 'name'] as const;
export type MeetStep = (typeof MEET_STEPS)[number];
