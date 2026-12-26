import type { HealthBarRates } from '../types/health-bar';

/** One editable number on the Health bars settings screen. */
export interface HealthRateRow {
  key: keyof HealthBarRates;
  label: string;
  hint?: string;
  /** Asked in the edit dialog. */
  question: string;
  suffix: string;
  max: number;
  tone: 'heal' | 'hurt';
  format: (value: number) => string;
}

const hurt = (unit: string) => (value: number) => `−${value}${unit}`;
const heal = (unit: string) => (value: number) => `+${value}${unit}`;

export const HEALTH_RATE_SECTIONS: ReadonlyArray<{ title: string; rows: readonly HealthRateRow[] }> = [
  {
    title: 'Damage',
    rows: [
      {
        key: 'lowPerHour',
        label: 'Need below its line',
        question: 'Health a need takes per hour once it is below its craving line.',
        suffix: '/h',
        max: 200,
        tone: 'hurt',
        format: hurt('/h'),
      },
      {
        key: 'nudgePerHour',
        label: 'Need below its nudge line',
        question: 'Health a need takes per hour once it is below its nudge line.',
        suffix: '/h',
        max: 200,
        tone: 'hurt',
        format: hurt('/h'),
      },
      {
        key: 'emptyPerHour',
        label: 'Need at 0%',
        question: 'Health a need takes per hour while it is empty.',
        suffix: '/h',
        max: 200,
        tone: 'hurt',
        format: hurt('/h'),
      },
      {
        key: 'debtPerHour',
        label: 'Short sleep',
        hint: 'Both bars, per hour short, while awake',
        question: 'Health each hour missing from last night takes from both bars per hour awake.',
        suffix: '/h',
        max: 50,
        tone: 'hurt',
        format: hurt('/h'),
      },
      {
        key: 'debtMaxHours',
        label: 'Most hours short',
        hint: 'The most one night can count',
        question: 'The most missing hours that count for one night. Lower it if a short night hurts too much.',
        suffix: 'h',
        max: 24,
        tone: 'hurt',
        format: value => `${value}h`,
      },
    ],
  },
  {
    title: 'Healing',
    rows: [
      {
        key: 'asleepPerHour',
        label: 'Asleep',
        hint: 'Both bars, up to your sleep target',
        question: 'Health both bars get back per hour asleep.',
        suffix: '/h',
        max: 200,
        tone: 'heal',
        format: heal('/h'),
      },
      {
        key: 'calmPerHour',
        label: 'Awake, nothing low',
        hint: 'Each bar on its own, after enough sleep',
        question: 'Health a bar gets back per hour awake while none of its needs is low.',
        suffix: '/h',
        max: 200,
        tone: 'heal',
        format: heal('/h'),
      },
      {
        key: 'sunPerMinute',
        label: 'Sunlight',
        hint: 'Both bars',
        question: 'Health both bars get back per minute outside in daylight.',
        suffix: '/min',
        max: 20,
        tone: 'heal',
        format: heal('/min'),
      },
      {
        key: 'sunDailyMax',
        label: 'Sunlight, most a day',
        question: 'The most health sunlight gives each bar in a day.',
        suffix: 'HP',
        max: 1000,
        tone: 'heal',
        format: heal(''),
      },
    ],
  },
  {
    title: 'Workouts',
    rows: [
      {
        key: 'workoutPerMinute',
        label: 'Workout cost',
        hint: 'Body, per minute of training or Cardio',
        question: 'Health a workout takes from Body per minute.',
        suffix: '/min',
        max: 20,
        tone: 'hurt',
        format: hurt('/min'),
      },
      {
        key: 'workoutMax',
        label: 'Most a workout costs',
        question: 'The most health one workout, or a day of Cardio, takes from Body.',
        suffix: 'HP',
        max: 1000,
        tone: 'hurt',
        format: hurt(''),
      },
      {
        key: 'paybackFullPct',
        label: 'Paid back: sleep target reached',
        question: 'Share of the workout cost the next sleep pays back when you reach your sleep target.',
        suffix: '%',
        max: 500,
        tone: 'heal',
        format: value => `${value}%`,
      },
      {
        key: 'paybackNearPct',
        label: 'Paid back: up to 1h short',
        question: 'Share of the workout cost paid back when you sleep up to an hour less than your target.',
        suffix: '%',
        max: 500,
        tone: 'heal',
        format: value => `${value}%`,
      },
      {
        key: 'paybackShortPct',
        label: 'Paid back: shorter sleep',
        question: 'Share of the workout cost paid back when you sleep over an hour less than your target.',
        suffix: '%',
        max: 500,
        tone: 'heal',
        format: value => `${value}%`,
      },
    ],
  },
];
