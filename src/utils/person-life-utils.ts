import type { Person } from '../types/person';
import { formatLunarDate, getLunarDate } from './lunar-date';
import { formatBirthday, parseBirthday } from './people-utils';

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim();

/** "Vietnamese", "Việt Nam", "Vietnamese American", "VN"... */
export const isVietnamese = (nationality = '') => /\bviet|^vn$/.test(plain(nationality));

/** A stored date in the Vietnamese lunar calendar, or undefined without a year or before 1813. */
export function formatStoredLunarDate(date = ''): string | undefined {
  const parsed = parseBirthday(date);
  if (parsed?.year == null) return undefined;
  const lunar = getLunarDate(parsed.year, parsed.month, parsed.day);
  return lunar && formatLunarDate(lunar);
}

/** "Died 1 Apr 2023 · Lunar 11 tháng 2 nhuận, Quý Mão" (lunar for Vietnamese people), or "Deceased" without a date. */
export function describeDeath({ deathDate, nationality }: Pick<Person, 'deathDate' | 'nationality'>): string {
  const date = formatBirthday(deathDate ?? '');
  if (!date) return 'Deceased';
  const lunar = isVietnamese(nationality) ? formatStoredLunarDate(deathDate) : undefined;
  return `Died ${date}${lunar ? ` · Lunar ${lunar}` : ''}`;
}

/** Why a date of death can't be right, or undefined when it can. */
export function getDeathDateProblem(deathDate: string, birthday: string, now: number): string | undefined {
  const death = parseBirthday(deathDate);
  if (death?.year == null) return undefined;
  const dayOf = (year: number, month: number, day: number) => year * 10_000 + month * 100 + day;
  const died = dayOf(death.year, death.month, death.day);
  const today = new Date(now);
  if (died > dayOf(today.getFullYear(), today.getMonth() + 1, today.getDate())) return 'in the future';
  const birth = parseBirthday(birthday);
  if (birth?.year != null && died < dayOf(birth.year, birth.month, birth.day)) return 'before their birthday';
  return undefined;
}

/**
 * Nationalities to offer under the field. While it's empty: the ones your people have, most common first, then
 * Vietnamese. While typing: the ones that start with it, then those with a word that does.
 */
export function suggestNationalities(text: string, people: Person[], all: readonly string[], limit = 4): string[] {
  const typed = plain(text);
  const counts = new Map<string, number>();
  for (const person of people) {
    const name = person.nationality?.trim();
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const used = [...counts].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  if (!typed) return [...new Set([...used, 'Vietnamese'])].slice(0, limit);
  const options = [...new Set([...used, ...all])].map(name => ({ name, key: plain(name) }));
  if (options.some(({ key }) => key === typed)) return [];
  const starts = options.filter(({ key }) => key.startsWith(typed));
  const inside = options.filter(({ key }) => !key.startsWith(typed) && key.includes(` ${typed}`));
  // "Việt Nam" and "VN" are nobody's nationality in the list, but mean this one
  const vietnamese = isVietnamese(text) ? [{ name: 'Vietnamese', key: '' }] : [];
  return [...new Set([...starts, ...inside, ...vietnamese].map(({ name }) => name))].slice(0, limit);
}
