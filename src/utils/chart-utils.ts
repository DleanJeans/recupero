export interface PixelPoint {
  x: number;
  y: number;
}

function distanceToSegment(p: PixelPoint, a: PixelPoint, b: PixelPoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/**
 * Drops points that sit within `tolerance` pixels of the straight line through their neighbours
 * (Ramer-Douglas-Peucker), so a chart draws a few long strokes instead of many tiny ones.
 * Always keeps the first and last point.
 */
export function simplifyPolyline<T extends PixelPoint>(points: readonly T[], tolerance = 0.75): T[] {
  if (points.length <= 2) return [...points];
  const keep = new Array<boolean>(points.length).fill(false);
  keep[0] = true;
  keep[points.length - 1] = true;
  const stack: Array<[number, number]> = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop() as [number, number];
    let maxDistance = 0;
    let index = -1;
    for (let i = start + 1; i < end; i++) {
      const distance = distanceToSegment(points[i], points[start], points[end]);
      if (distance > maxDistance) {
        maxDistance = distance;
        index = i;
      }
    }
    if (index !== -1 && maxDistance > tolerance) {
      keep[index] = true;
      stack.push([start, index], [index, end]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

export interface TrendPoint {
  x: number;
  y: number;
}

/** Value of a piecewise-linear line at x (clamped to its ends; a jump at one x takes the later value). */
export function valueAt(points: readonly TrendPoint[], x: number, hint = { i: 0 }): number {
  if (x <= points[0].x) return points[0].y;
  const last = points[points.length - 1];
  if (x >= last.x) return last.y;
  while (hint.i + 1 < points.length - 1 && points[hint.i + 1].x <= x) hint.i++;
  const a = points[hint.i];
  const b = points[hint.i + 1];
  return b.x === a.x ? b.y : a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
}

/**
 * Smooth trend through a jagged line: a centred moving average over `windowMs` of the piecewise-linear
 * signal, applied twice (a bell-shaped blend, no kinks), sampled every `windowMs / 8`.
 * The line is held flat past both ends, so the window never shrinks and the trend does not chase
 * the raw line at the start or at "now". With a one-day window the daily sawtooth averages out.
 */
export function movingAverageTrend(points: readonly TrendPoint[], windowMs: number): TrendPoint[] {
  if (points.length < 2) return [...points];
  const start = points[0].x;
  const end = points[points.length - 1].x;
  if (end <= start) return [...points];
  const fine = windowMs / 24;
  const pad = Math.ceil(windowMs / fine); // samples of flat padding on each side, for two passes
  const count = Math.ceil((end - start) / fine) + 1;
  const hint = { i: 0 };
  const signal = Array.from({ length: count + 2 * pad }, (_, k) => valueAt(points, start + (k - pad) * fine, hint));
  const average = (input: number[]): number[] => {
    const half = Math.floor(windowMs / fine / 2);
    const prefix = new Array<number>(input.length + 1).fill(0);
    for (let k = 0; k < input.length; k++) prefix[k + 1] = prefix[k] + input[k];
    return input.map((_, k) => {
      const lo = Math.max(0, k - half);
      const hi = Math.min(input.length - 1, k + half);
      return (prefix[hi + 1] - prefix[lo]) / (hi - lo + 1);
    });
  };
  const smooth = average(average(signal));
  const result: TrendPoint[] = [];
  const step = windowMs / 8;
  const total = Math.max(1, Math.ceil((end - start) / step));
  for (let n = 0; n <= total; n++) {
    const x = Math.min(end, start + n * step);
    const k = Math.min(count - 1, Math.round((x - start) / fine)) + pad;
    result.push({ x, y: smooth[k] });
  }
  return result;
}

/** How much a line rose (or fell) per `unit` of x, on average. Gaps (`breakBefore`) are left out, and a line that
 *  covers less than one unit gives nothing: a few hours would be blown up into a whole day. */
export function getChangePerUnit<T extends TrendPoint & { breakBefore?: boolean }>(
  points: readonly T[],
  unit: number,
): number | undefined {
  let rise = 0;
  let run = 0;
  for (const part of splitAtBreaks(points)) {
    rise += part[part.length - 1].y - part[0].y;
    run += part[part.length - 1].x - part[0].x;
  }
  return run >= unit ? (rise / run) * unit : undefined;
}

/** A trend in hours per day as shown, e.g. "+1.2h/day", with which way it goes once rounded. */
export function describeHoursPerDay(perDay: number): { text: string; direction: 'up' | 'down' | 'flat' } {
  const rounded = Math.round(perDay * 10) / 10;
  if (rounded === 0) return { text: '0h/day', direction: 'flat' };
  const sign = rounded > 0 ? '+' : '';
  return { text: `${sign}${rounded}h/day`, direction: rounded > 0 ? 'up' : 'down' };
}

/** Thins a long line to about `max` points, keeping each group's highest and lowest (so daily peaks and lows stay)
 *  and every jump (two points at the same x). */
export function thinPoints<T extends { x: number; y: number }>(points: readonly T[], max: number): readonly T[] {
  if (points.length <= max) return points;
  const size = Math.ceil(points.length / max) * 2;
  const keep = new Set<number>([0, points.length - 1]);
  for (let start = 0; start < points.length; start += size) {
    let low = start;
    let high = start;
    for (let i = start; i < Math.min(points.length, start + size); i++) {
      if (points[i].y < points[low].y) low = i;
      if (points[i].y > points[high].y) high = i;
      if (points[i - 1]?.x === points[i].x || points[i + 1]?.x === points[i].x) keep.add(i);
    }
    keep.add(low).add(high);
  }
  return points.filter((_, i) => keep.has(i));
}

/** Splits a line before each point marked `breakBefore`, so nothing is drawn across the gap. */
export function splitAtBreaks<T extends { breakBefore?: boolean }>(points: readonly T[]): T[][] {
  const parts: T[][] = [];
  for (const point of points) {
    if (parts.length === 0 || point.breakBefore) parts.push([point]);
    else parts[parts.length - 1].push(point);
  }
  return parts;
}

/** Drops the first or last axis label when it sits closer than `minGap` to its neighbour (part days at the ends). */
export function dropCrowdedEnds<T extends { center: number }>(labels: readonly T[], minGap: number): T[] {
  const out = [...labels];
  if (out.length > 1 && out[1].center - out[0].center < minGap) out.shift();
  if (out.length > 1 && out[out.length - 1].center - out[out.length - 2].center < minGap) out.pop();
  return out;
}

/** The two ends of each gap a `breakBefore` leaves, as separate two-point lines, so the gap can be drawn too. */
export function getGapBridges<T extends { breakBefore?: boolean }>(points: readonly T[]): T[] {
  return points.flatMap((point, i) =>
    i > 0 && point.breakBefore
      ? [
          { ...points[i - 1], breakBefore: true },
          { ...point, breakBefore: false },
        ]
      : [],
  );
}

/** Evenly spaced spots every `step` pixels between `a` and `b`, the ends left out: the dots of a dotted line. */
export function getDotsAlong(a: PixelPoint, b: PixelPoint, step: number): PixelPoint[] {
  const count = Math.max(0, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step) - 1);
  return Array.from({ length: count }, (_, i) => {
    const share = (i + 1) / (count + 1);
    return { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share };
  });
}

/** Cuts a line into dashes `dash` pixels long, `gap` apart. They run on evenly around its corners, where a dash is
 *  cut in two. */
export function getDashesAlong(points: readonly PixelPoint[], dash: number, gap: number): [PixelPoint, PixelPoint][] {
  const dashes: [PixelPoint, PixelPoint][] = [];
  const period = dash + gap;
  let walked = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i];
    const b = points[i + 1];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length === 0) continue;
    const at = (distance: number): PixelPoint => ({
      x: a.x + ((b.x - a.x) * distance) / length,
      y: a.y + ((b.y - a.y) * distance) / length,
    });
    for (let n = Math.floor(walked / period); n * period < walked + length; n++) {
      const from = Math.max(0, n * period - walked);
      const to = Math.min(length, n * period + dash - walked);
      if (to > from) dashes.push([at(from), at(to)]);
    }
    walked += length;
  }
  return dashes;
}
