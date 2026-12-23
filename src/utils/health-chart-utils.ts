import type { HealthBarId, HealthPoint, HealthState } from '../types/health-bar';
import { addLocalDays } from './need-history-utils';
import { formatCompactDate } from './time-utils';

export type HealthChartRange = 'week' | 'month';

const MS_PER_HOUR = 3_600_000;
const RANGE_DAYS: Record<HealthChartRange, number> = { week: 7, month: 30 };
/** Hours between the points drawn, so a month stays as light as a week. */
const RANGE_STEP_HOURS: Record<HealthChartRange, number> = { week: 2, month: 8 };
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_LABEL_EVERY_DAYS = 7;

interface XY {
  x: number;
  y: number;
}

export interface HealthChartData {
  from: number;
  lines: Record<HealthBarId, XY[]>;
  /** On the Mind line. */
  giveIns: XY[];
  /** On the Body line. */
  workouts: XY[];
  xLabels: Array<{ x: number; label: string }>;
}

/** The point at or just before `ts`. */
function pointAt(points: readonly HealthPoint[], ts: number): HealthPoint | undefined {
  let lo = 0;
  let hi = points.length - 1;
  let found: HealthPoint | undefined;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid].ts <= ts) {
      found = points[mid];
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return found;
}

export function getHealthChart(
  health: Pick<HealthState, 'points' | 'marks'>,
  range: HealthChartRange,
  now: number,
): HealthChartData {
  const from = addLocalDays(now, -RANGE_DAYS[range]);
  const inRange = health.points.filter(point => point.ts >= from);
  const stepMs = RANGE_STEP_HOURS[range] * MS_PER_HOUR;
  const shown = inRange.filter((point, i) => point.ts % stepMs === 0 || i === 0 || i === inRange.length - 1);
  const dots = (times: readonly number[], bar: HealthBarId) =>
    times.flatMap(ts => {
      const point = ts >= from ? pointAt(health.points, ts) : undefined;
      return point ? [{ x: ts, y: point[bar] }] : [];
    });

  const xLabels: HealthChartData['xLabels'] = [];
  const day = new Date(from);
  day.setHours(12, 0, 0, 0);
  for (let i = 0; day.getTime() < now; i++) {
    const x = day.getTime();
    if (x >= from) {
      if (range === 'week') xLabels.push({ x, label: WEEKDAYS[day.getDay()] });
      else if (i % MONTH_LABEL_EVERY_DAYS === 1) xLabels.push({ x, label: formatCompactDate(x) });
    }
    day.setDate(day.getDate() + 1);
  }
  return {
    from,
    lines: {
      mind: shown.map(point => ({ x: point.ts, y: point.mind })),
      body: shown.map(point => ({ x: point.ts, y: point.body })),
    },
    giveIns: dots(health.marks.giveIns, 'mind'),
    workouts: dots(health.marks.workouts, 'body'),
    xLabels,
  };
}
