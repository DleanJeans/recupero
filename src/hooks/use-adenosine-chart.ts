import { useMemo } from 'react';
import { useAdenosineStore } from '../store/adenosine-store';
import { getTonightLines } from '../utils/adenosine-graph-utils';
import {
  ADENOSINE_LOOKBACK_CHOICES,
  type AdenosineState,
  formatShortDate,
  formatSleepDay,
  getChartStart,
  getDayStarts,
} from '../utils/adenosine-utils';
import {
  describeHoursPerDay,
  getChangePerUnit,
  getGapBridges,
  movingAverageTrend,
  splitAtBreaks,
} from '../utils/chart-utils';
import { Colors } from '../utils/colors';
import { formatLookback } from '../utils/lookback-ruler-utils';

const MS_PER_DAY = 24 * 3_600_000;
const LABEL_INSET_MS = 3 * 3_600_000;
/** Up to this look-back the chart names each day and shades each sleep; longer ones get a few dates. */
const DAY_NAME_MAX_DAYS = 7;
const SHADE_MAX_DAYS = 30;
/** Longer look-backs make the hours until bedtime too thin for a line at now. */
const NOW_LINE_MAX_DAYS = 30;
const DATE_LABELS = 4;
/** The jagged real line, dimmed so the trend curve stands out. */
const RAW_LINE_COLOR = '#7a5c13';
/** Its dashes, a little brighter: short strokes look dimmer than a whole line. */
const RAW_DASH_COLOR = '#a67c1c';
export type AdenosineChart = ReturnType<typeof useAdenosineChart>;

/** What the Adenosine graph draws: the lines, their time range and labels over the look-back window, then dashes on to
 *  bedtime (`tonight`) when it's known. */
export function useAdenosineChart({
  now,
  points,
  sleeps,
  tonightAt,
}: Pick<AdenosineState, 'points' | 'sleeps'> & { now: number; tonightAt?: number }) {
  const model = useAdenosineStore(state => state.model);
  const clearPerHour = useAdenosineStore(state => state.clearPerHour);
  const maxHours = useAdenosineStore(state => state.maxHours);
  const lookbackDays = useAdenosineStore(state => state.lookbackDays);
  const from = now - lookbackDays * MS_PER_DAY;

  return useMemo(() => {
    const shown = points.filter(point => point.ts >= from);
    const before = [...points].reverse().find(point => point.ts < from);
    const next = points.find(point => point.ts >= from);
    // Start the line at the left edge, part-way along the segment that crosses it.
    if (before && next && !next.afterGap) {
      const share = (from - before.ts) / (next.ts - before.ts);
      shown.unshift({ ts: from, hours: before.hours + (next.hours - before.hours) * share });
    }
    // No sleep logged before the first point, so the chart starts where the data does (no empty gap at the left).
    const start = getChartStart(from, shown[0]?.ts);
    const linePoints = shown.map(point => ({ x: point.ts, y: point.hours, breakBefore: point.afterGap }));
    // Each side of a gap is averaged on its own.
    const trend = splitAtBreaks(linePoints).flatMap(part =>
      movingAverageTrend(part, MS_PER_DAY).map((point, i) => ({ ...point, breakBefore: i === 0 })),
    );
    const unlogged = getGapBridges(trend);
    const tonight =
      tonightAt == null
        ? undefined
        : getTonightLines(splitAtBreaks(linePoints).at(-1) ?? [], trend, tonightAt, { model, maxHours, clearPerHour });
    const end = tonightAt ?? now;
    const top = Math.max(maxHours + 4, ...[...linePoints, ...(tonight?.line ?? [])].map(point => point.y));
    const perDay = getChangePerUnit(trend, MS_PER_DAY);
    // Label by what is shown: with little data in a long look-back, dates would repeat.
    const shownDays = (now - start) / MS_PER_DAY;
    return {
      title:
        ADENOSINE_LOOKBACK_CHOICES.find(choice => choice.days === lookbackDays)?.title ??
        `Last ${formatLookback(lookbackDays)}`,
      start,
      end,
      /** Where the dashes start. */
      nowLine: tonight && lookbackDays <= NOW_LINE_MAX_DAYS ? now : undefined,
      hasTonight: tonight != null,
      maxHours,
      series: [
        { key: 'buildup', color: RAW_LINE_COLOR, points: linePoints, width: 1.5 },
        { key: 'trend', color: Colors.type.neutral, points: trend, width: 3 },
        // Days with no sleep logged: dotted across, so the graph doesn't look broken.
        { key: 'unlogged', color: Colors.type.neutral, points: unlogged, width: 2, dotted: true },
        { key: 'tonight', color: RAW_DASH_COLOR, points: tonight?.line ?? [], width: 1.5, dashed: true },
        { key: 'tonight-trend', color: Colors.type.neutral, points: tonight?.trend ?? [], width: 3, dashed: true },
      ],
      perDay: perDay == null ? undefined : describeHoursPerDay(perDay),
      hasGaps: unlogged.length > 0,
      yMax: Math.ceil(top / 4) * 4,
      // Sleep bands only while they're wide enough to see.
      shade:
        lookbackDays <= SHADE_MAX_DAYS
          ? sleeps
              .filter(sleep => sleep.end > start)
              .map(sleep => ({ from: Math.max(start, sleep.start), to: sleep.end }))
          : undefined,
      xLabels:
        shownDays <= DAY_NAME_MAX_DAYS
          ? // Each day's name at its noon, kept inside the chart for the first and last (part) days.
            getDayStarts(start, now).map(ts => ({
              x: Math.min(end - LABEL_INSET_MS, Math.max(start + LABEL_INSET_MS, ts + MS_PER_DAY / 2)),
              label: formatSleepDay(ts),
            }))
          : Array.from({ length: DATE_LABELS }, (_, i) => {
              const x = start + ((end - start) * (i + 0.5)) / DATE_LABELS;
              return { x, label: formatShortDate(x) };
            }),
    };
  }, [points, sleeps, from, now, tonightAt, model, maxHours, clearPerHour, lookbackDays]);
}
