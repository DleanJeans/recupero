import type { HealthBarId, HealthCause, HealthLogEntry, HealthState } from '../types/health-bar';
import { getHealthTone, type HealthTone, MAX_HEALTH } from './health-bar-utils';
import { getPaybackPct } from './health-replay';
import { NEED_INFO } from './need-utils';
import { formatDuration } from './time-utils';

const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;

const needLabel = (needId: string | undefined) => (needId && NEED_INFO[needId]?.label) || 'A need';
const formatMinutes = (minutes: number) => formatDuration(Math.round(minutes) * MS_PER_MINUTE);

/** "+25", "−120", "0". */
export function formatHp(amount: number): string {
  const rounded = Math.round(amount);
  if (rounded === 0) return '0';
  return rounded > 0 ? `+${rounded}` : `−${Math.abs(rounded)}`;
}

export const formatHpRate = (perHour: number) => `${formatHp(perHour)}/h`;

/** "820 HP · 640 MP": Body's health is HP and Mind's is MP. */
export const formatHealthPoints = (health: Record<HealthBarId, { hp: number }>) =>
  `${Math.round(health.body.hp)} HP · ${Math.round(health.mind.hp)} MP`;

function formatSince(ts: number, now: number, formatClock: (ts: number) => string): string {
  const sameDay = new Date(ts).toDateString() === new Date(now).toDateString();
  return sameDay ? `since ${formatClock(ts)}` : `for ${formatDuration(now - ts)}`;
}

/** The line under a bar: how fast it moves right now, and why. */
export function getHealthLine(
  bar: HealthBarId,
  health: HealthState,
  now: number,
  formatClock: (ts: number) => string,
  paybackFullPct: number,
): { text: string; reasons?: string; hurting: boolean } {
  const { hp, low, ratePerHour } = health[bar];
  if (ratePerHour < 0) {
    const reasons: string[] = [];
    const names = low.map(item => needLabel(item.needId));
    const isShort = health.shortHours > 0;
    // With short sleep too there's no room for since when.
    if (names.length === 1)
      reasons.push(isShort ? `${names[0]} low` : `${names[0]} low ${formatSince(low[0].since, now, formatClock)}`);
    else if (names.length === 2) reasons.push(`${names[0]} and ${names[1]} low`);
    else if (names.length > 2) reasons.push(`${names[0]}, ${names[1]} +${names.length - 2} low`);
    if (isShort) reasons.push(`slept ${formatDuration(health.shortHours * MS_PER_HOUR)} short`);
    return {
      text: [formatHpRate(ratePerHour), ...reasons].join(' · '),
      reasons: reasons.join(' · '),
      hurting: true,
    };
  }
  const speed = hp >= MAX_HEALTH ? 'Full' : formatHpRate(ratePerHour);
  if (bar === 'body' && health.pending) {
    const best = (health.pending.cost * paybackFullPct) / 100;
    return { text: `${speed} · tonight's sleep pays back up to ${formatHp(best)}`, hurting: false };
  }
  return { text: `${speed} · nothing low`, hurting: false };
}

/** What a cause is called in "What moved it today". */
export function getHealthCauseLabel(cause: HealthCause): string {
  const length = cause.minutes != null && cause.minutes >= 1 ? ` ${formatMinutes(cause.minutes)}` : '';
  switch (cause.kind) {
    case 'need':
      return `${needLabel(cause.needId)} low`;
    case 'shortSleep':
      return 'Short sleep';
    case 'asleep':
      return `Asleep${length}`;
    case 'nap':
      return `Nap${length}`;
    case 'calm':
      return 'Calm hours';
    case 'sunlight':
      return `Sunlight${length}`;
    case 'workout':
      return `${cause.name ?? 'Workout'}${length}`;
    case 'cardio':
      return `Cardio${length}`;
    case 'payback':
      return 'Workout paid back';
  }
}

/** One line of the Health screen's log: what happened and what it did. */
export function getHealthLogText(entry: HealthLogEntry, targetSleepHours: number): { text: string; value?: string } {
  const length = entry.minutes != null ? formatMinutes(entry.minutes) : '';
  const short = entry.shortHours ? `${formatDuration(entry.shortHours * MS_PER_HOUR)} short` : undefined;
  const value =
    entry.amount != null ? formatHp(entry.amount) : entry.rate != null ? formatHpRate(entry.rate) : undefined;
  switch (entry.kind) {
    case 'woke': {
      const parts = [`Woke, slept ${length} of ${targetSleepHours}h`];
      if (entry.amount != null) parts.push('workout paid back');
      if (short) parts.push(short);
      return { text: parts.join(' · '), value };
    }
    case 'nap':
      return { text: short ? `Nap, ${length} · still ${short}` : `Nap, ${length}` };
    case 'needLow':
      return { text: `${needLabel(entry.needId)} dropped below its line`, value };
    case 'needBack':
      return { text: `${needLabel(entry.needId)} no longer low` };
    case 'workout':
      return { text: `${entry.name ?? 'Workout'}, ${length}`, value };
    case 'cardio':
      return { text: `Cardio, ${length}`, value };
    case 'sunlight':
      return { text: `Sunlight, ${length}` };
    case 'gaveIn':
      return { text: `Gave in: ${entry.name}` };
  }
}

export interface PaybackChoice {
  label: string;
  hp: number;
  /** Whether it pays back at least the whole cost. */
  full: boolean;
}

/** What tonight's sleep would pay back: target reached, up to an hour short, and less. */
export function getPaybackChoices(
  cost: number,
  targetHours: number,
  rates: Parameters<typeof getPaybackPct>[2],
): PaybackChoice[] {
  const choice = (label: string, hours: number): PaybackChoice => {
    const pct = getPaybackPct(hours, targetHours, rates);
    return { label, hp: Math.round((cost * pct) / 100), full: pct >= 100 };
  };
  return [
    choice(`${targetHours}h or more`, targetHours),
    choice(`${targetHours - 1}h`, targetHours - 1),
    choice('Less', targetHours - 2),
  ];
}

export const HEALTH_TONE_LABELS: Record<HealthTone, string> = { good: 'Good', low: 'Low', critical: 'Critical' };

export function getHealthToneLabel(hp: number): string {
  return hp <= 0 ? 'Knocked out' : HEALTH_TONE_LABELS[getHealthTone(hp)];
}
