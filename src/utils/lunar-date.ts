/**
 * The Vietnamese lunar calendar (âm lịch), worked out from the sun and the moon the way the official one is:
 *
 * - A month starts on the day of the new moon.
 * - Month 11 is the one with the winter solstice.
 * - With 13 months from one month 11 to the next, the first of them in which the sun enters no new 30° step of the
 *   year is the leap month (tháng nhuận) and repeats the number before it.
 *
 * "The day of" depends on the time zone, so the calendar can differ from the Chinese one by a day, or by a month as in
 * 1985. Vietnam has used UTC+7 since 1 January 1968 (Decision 121/CP). From 1813 to 1967 its calendar was the same as
 * the Chinese one (Ho Ngoc Duc): UTC+8, and Beijing's own local time until 1928. The South kept UTC+8 until 1975, which
 * isn't told apart here. New moons and the sun's place are from Meeus, Astronomical Algorithms (chapters 49 and 25).
 */

export interface LunarDate {
  day: number;
  month: number;
  /** The second of two months with the same number (tháng nhuận). */
  leap: boolean;
  year: number;
}

/** Before 1813 Vietnam's calendar followed older rules of its own. */
export const LUNAR_MIN_YEAR = 1813;
export const LUNAR_MAX_YEAR = 2100;

const RAD = Math.PI / 180;
const DAY_MS = 86_400_000;
/** Julian day of 1 January 1970, 0:00 UTC. */
const UNIX_EPOCH_JD = 2_440_587.5;
const SYNODIC_MONTH = 29.530588861;

/** The Julian day number (at noon) of a calendar day. */
function toDayNumber(year: number, month: number, day: number): number {
  return Math.round(Date.UTC(year, month - 1, day) / DAY_MS + UNIX_EPOCH_JD + 0.5);
}

const VIETNAM_ZONE_START = toDayNumber(1968, 1, 1);
const CHINA_ZONE_START = toDayNumber(1929, 1, 1);

/** Beijing's local time is 7:45:40 ahead. The minute more makes up for the rounding in the sun's place. */
const OLD_BEIJING_OFFSET = 7.78;

/** Months that printed calendars of the time started a day later (or earlier) than the new moon worked out today. */
const PRINTED_STARTS = new Map<number, number>([
  [toDayNumber(1813, 4, 30), 1],
  [toDayNumber(1817, 10, 10), 1],
  [toDayNumber(1820, 12, 5), 1],
  [toDayNumber(1823, 5, 10), 1],
  [toDayNumber(1842, 1, 12), -1],
  [toDayNumber(1842, 11, 2), 1],
  [toDayNumber(1849, 9, 16), 1],
  [toDayNumber(1856, 11, 27), 1],
  [toDayNumber(1861, 11, 2), 1],
  [toDayNumber(1869, 5, 11), 1],
  [toDayNumber(1880, 11, 2), 1],
  [toDayNumber(1887, 3, 24), 1],
  [toDayNumber(1906, 4, 23), 1],
]);

/** Hours ahead of UTC that the calendar in use on that day was worked out for. */
function getCalendarOffset(dayNumber: number): number {
  if (dayNumber >= VIETNAM_ZONE_START) return 7;
  if (dayNumber >= CHINA_ZONE_START) return 8;
  return OLD_BEIJING_OFFSET;
}

/** Days between the even time of the formulas and clock time, which follows the Earth's turning (Espenak & Meeus). */
function getDeltaT(julianDay: number): number {
  const year = 2000 + (julianDay - 2_451_545) / 365.25;
  let seconds: number;
  if (year < 1860) seconds = 10;
  else if (year < 1900) {
    const t = year - 1860;
    seconds = 7.62 + 0.5737 * t - 0.251754 * t ** 2 + 0.01680668 * t ** 3 - 0.0004473624 * t ** 4 + t ** 5 / 233_174;
  } else if (year < 1920) {
    const t = year - 1900;
    seconds = -2.79 + 1.494119 * t - 0.0598939 * t ** 2 + 0.0061966 * t ** 3 - 0.000197 * t ** 4;
  } else if (year < 1941) {
    const t = year - 1920;
    seconds = 21.2 + 0.84493 * t - 0.0761 * t ** 2 + 0.0020936 * t ** 3;
  } else if (year < 1961) {
    const t = year - 1950;
    seconds = 29.07 + 0.407 * t - t ** 2 / 233 + t ** 3 / 2547;
  } else if (year < 1986) {
    const t = year - 1975;
    seconds = 45.45 + 1.067 * t - t ** 2 / 260 - t ** 3 / 718;
  } else if (year < 2005) {
    const t = year - 2000;
    seconds =
      63.86 + 0.3345 * t - 0.060374 * t ** 2 + 0.0017275 * t ** 3 + 0.000651814 * t ** 4 + 0.00002373599 * t ** 5;
  } else if (year < 2050) {
    const t = year - 2000;
    seconds = 62.92 + 0.32217 * t + 0.005589 * t ** 2;
  } else {
    seconds = -20 + 32 * ((year - 1820) / 100) ** 2 - 0.5628 * (2150 - year);
  }
  return seconds / 86_400;
}

/** Julian day (clock time) of new moon number k, counted from the one of 6 January 2000. */
function getNewMoon(k: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;
  const mean = 2_451_550.09766 + SYNODIC_MONTH * k + 0.00015437 * T2 - 0.00000015 * T3 + 0.00000000073 * T4;
  const E = 1 - 0.002516 * T - 0.0000074 * T2;
  const M = (2.5534 + 29.1053567 * k - 0.0000014 * T2 - 0.00000011 * T3) * RAD;
  const Mm = (201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4) * RAD;
  const F = (160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4) * RAD;
  const node = (124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3) * RAD;
  const { sin } = Math;
  let correction =
    -0.4072 * sin(Mm) +
    0.17241 * E * sin(M) +
    0.01608 * sin(2 * Mm) +
    0.01039 * sin(2 * F) +
    0.00739 * E * sin(Mm - M) -
    0.00514 * E * sin(Mm + M) +
    0.00208 * E * E * sin(2 * M) -
    0.00111 * sin(Mm - 2 * F) -
    0.00057 * sin(Mm + 2 * F) +
    0.00056 * E * sin(2 * Mm + M) -
    0.00042 * sin(3 * Mm) +
    0.00042 * E * sin(M + 2 * F) +
    0.00038 * E * sin(M - 2 * F) -
    0.00024 * E * sin(2 * Mm - M) -
    0.00017 * sin(node) -
    0.00007 * sin(Mm + 2 * M) +
    0.00004 * sin(2 * Mm - 2 * F) +
    0.00004 * sin(3 * M) +
    0.00003 * sin(Mm + M - 2 * F) +
    0.00003 * sin(2 * Mm + 2 * F) -
    0.00003 * sin(Mm + M + 2 * F) +
    0.00003 * sin(Mm - M + 2 * F) -
    0.00002 * sin(Mm - M - 2 * F) -
    0.00002 * sin(3 * Mm + M) +
    0.00002 * sin(4 * Mm);
  // The planets' pull: amplitude in millionths of a day, start angle and step per month
  for (const [amplitude, start, step] of PLANET_TERMS) correction += amplitude * 1e-6 * sin((start + step * k) * RAD);
  correction += 0.000325 * sin((299.77 + 0.107408 * k - 0.009173 * T2) * RAD);
  const time = mean + correction;
  return time - getDeltaT(time);
}

const PLANET_TERMS: ReadonlyArray<readonly [number, number, number]> = [
  [165, 251.88, 0.016321],
  [164, 251.83, 26.651886],
  [126, 349.42, 36.412478],
  [110, 84.66, 18.206239],
  [62, 141.74, 53.303771],
  [60, 207.14, 2.453732],
  [56, 154.84, 7.30686],
  [47, 34.52, 27.261239],
  [42, 207.19, 0.121824],
  [40, 291.34, 1.844379],
  [37, 161.72, 24.198154],
  [35, 239.56, 25.513099],
  [23, 331.55, 3.592518],
];

/** The sun's apparent longitude in degrees (0 to 360) at a Julian day in clock time. */
function getSunLongitude(julianDay: number): number {
  const T = (julianDay + getDeltaT(julianDay) - 2_451_545) / 36_525;
  const M = (357.52911 + 35_999.05029 * T - 0.0001537 * T * T) * RAD;
  const center =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * M) +
    0.000289 * Math.sin(3 * M);
  const node = (125.04 - 1934.136 * T) * RAD;
  // Pulls of Venus, Jupiter and the moon, counted from 1900
  const C = T + 1;
  const planets =
    0.00134 * Math.cos((153.23 + 22_518.7541 * C) * RAD) +
    0.00154 * Math.cos((216.57 + 45_037.5082 * C) * RAD) +
    0.002 * Math.cos((312.69 + 32_964.3577 * C) * RAD) +
    0.00179 * Math.sin((350.74 + 445_267.1142 * C - 0.00144 * C * C) * RAD) +
    0.00178 * Math.sin((231.19 + 20.2 * C) * RAD);
  const longitude =
    280.46646 + 36_000.76983 * T + 0.0003032 * T * T + center + planets - 0.00569 - 0.00478 * Math.sin(node);
  return ((longitude % 360) + 360) % 360;
}

/** The day new moon number k falls on, in that time zone. */
function getNewMoonDay(k: number, offset: number): number {
  const day = Math.floor(getNewMoon(k) + 0.5 + offset / 24);
  return offset === OLD_BEIJING_OFFSET ? day + (PRINTED_STARTS.get(day) ?? 0) : day;
}

/** Which 30° step of the year (0 to 11) the sun is in as the day starts, in that time zone. */
const getSunStep = (dayNumber: number, offset: number) =>
  Math.floor(getSunLongitude(dayNumber - 0.5 - offset / 24) / 30);

/** The last new moon on or before a day. */
function getNewMoonNumberOn(dayNumber: number, offset: number): number {
  let k = Math.round((dayNumber - 2_451_550) / SYNODIC_MONTH) + 1;
  while (getNewMoonDay(k, offset) > dayNumber) k -= 1;
  return k;
}

/** The new moon that starts month 11, the month with the winter solstice of that year. */
function getMonth11(year: number, offset: number): number {
  const k = getNewMoonNumberOn(toDayNumber(year, 12, 31), offset);
  // The solstice came before this month did
  return getSunStep(getNewMoonDay(k, offset), offset) >= 9 ? k - 1 : k;
}

/** The lunar date of a calendar day, or undefined outside 1813 to 2100. */
export function getLunarDate(year: number, month: number, day: number): LunarDate | undefined {
  if (year < LUNAR_MIN_YEAR || year > LUNAR_MAX_YEAR) return undefined;
  const dayNumber = toDayNumber(year, month, day);
  const offset = getCalendarOffset(dayNumber);
  const current = getNewMoonNumberOn(dayNumber, offset);
  // The run of months from one month 11 up to the next that this month is in
  let first = getMonth11(year, offset);
  let next = first;
  let lunarYear = year;
  if (current >= first) next = getMonth11(year + 1, offset);
  else {
    first = getMonth11(year - 1, offset);
    lunarYear = year - 1;
  }
  let position = current - first;
  let leap = false;
  if (next - first === 13) {
    let leapPosition = 1;
    while (
      leapPosition < 12 &&
      getSunStep(getNewMoonDay(first + leapPosition, offset), offset) !==
        getSunStep(getNewMoonDay(first + leapPosition + 1, offset), offset)
    )
      leapPosition += 1;
    leap = position === leapPosition;
    if (position >= leapPosition) position -= 1;
  }
  return {
    day: dayNumber - getNewMoonDay(current, offset) + 1,
    month: ((position + 10) % 12) + 1,
    leap,
    // Months 11 and 12 still belong to the year they started in
    year: position < 2 ? lunarYear : lunarYear + 1,
  };
}

const STEMS = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
const BRANCHES = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];

/** A lunar year's name, e.g. "Giáp Thìn" for 2024. */
export const getLunarYearName = (year: number) => `${STEMS[(year + 6) % 10]} ${BRANCHES[(year + 8) % 12]}`;

/** "15 tháng 2 nhuận, Quý Mão". */
export function formatLunarDate({ day, month, leap, year }: LunarDate): string {
  return `${day} tháng ${month}${leap ? ' nhuận' : ''}, ${getLunarYearName(year)}`;
}
