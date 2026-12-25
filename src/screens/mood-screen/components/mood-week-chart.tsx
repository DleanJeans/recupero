import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { type ChartDot, type ChartSeries, NeedLineChart } from '../../../components/needs/charts/need-line-chart';
import { Text } from '../../../components/text';
import type { MoodData } from '../../../hooks/use-mood-data';
import { Colors } from '../../../utils/colors';
import {
  getCheckInLevelValue,
  getDayFraction,
  getMoodLevelColor,
  getMoodLevelEmoji,
  getMoodLevelName,
  getMoodWeekDates,
  MOOD_LEVELS,
} from '../../../utils/mood-utils';

const HEIGHT = 160;
const AXIS_WIDTH = 24;
const EMOJI_HEIGHT = 20;
/** The chart draws a little over and under the heights, so dots at the ends aren't cut off. */
const Y_MIN = 0.6;
const Y_MAX = 5.4;
/** Matches NeedLineChart's inner margin. */
const CHART_PAD = 4;
const levelTop = (level: number) => CHART_PAD + ((Y_MAX - level) / (Y_MAX - Y_MIN)) * (HEIGHT - 2 * CHART_PAD);

interface MoodWeekChartProps {
  data: MoodData;
  offset: number;
  selected: string;
  onSelect: (date: string) => void;
}

/** Seven days: a dot per check-in at its time, a line through the days' averages. Tap a day to open it. */
export function MoodWeekChart({ data, offset, selected, onSelect }: MoodWeekChartProps) {
  const { days, levels, dayCutoffHour, today } = data;
  const dates = useMemo(() => getMoodWeekDates(today, offset), [today, offset]);
  const { series, dots } = useMemo(() => {
    const line: ChartSeries = { key: 'average', color: Colors.cue.mood, width: 2.5, points: [] };
    const points: Array<{ x: number; y: number }> = [];
    const chartDots: ChartDot[] = [];
    dates.forEach((date, index) => {
      const day = days.get(date);
      if (!day) return;
      points.push({ x: index + 0.5, y: day.value });
      for (const checkIn of day.checkIns) {
        const value = getCheckInLevelValue(checkIn, levels);
        chartDots.push({
          key: checkIn.key,
          x: index + 0.12 + 0.76 * getDayFraction(checkIn.ts, date, dayCutoffHour),
          y: value,
          color: getMoodLevelColor(value),
        });
      }
    });
    return { series: [{ ...line, points }], dots: chartDots };
  }, [dates, days, levels, dayCutoffHour]);
  const selectedIndex = dates.indexOf(selected);

  return (
    <View style={styles.row}>
      <View style={styles.axis}>
        {MOOD_LEVELS.map(level => (
          <Text
            key={level}
            style={[styles.axisEmoji, { top: levelTop(level) - EMOJI_HEIGHT / 2 }]}
          >
            {getMoodLevelEmoji(level)}
          </Text>
        ))}
      </View>
      <View style={styles.plot}>
        <NeedLineChart
          xMin={0}
          xMax={7}
          yMin={Y_MIN}
          yMax={Y_MAX}
          height={HEIGHT}
          series={series}
          dots={dots}
          shade={selectedIndex >= 0 ? [{ from: selectedIndex, to: selectedIndex + 1 }] : undefined}
        />
        {MOOD_LEVELS.map(level => (
          <View
            key={level}
            style={[styles.gridLine, { top: levelTop(level) }]}
          />
        ))}
        <View style={styles.columns}>
          {dates.map(date => {
            const [year, month, dayOfMonth] = date.split('-').map(Number);
            const weekday = new Date(year, month - 1, dayOfMonth).toLocaleDateString('en-US', { weekday: 'short' });
            const day = days.get(date);
            const isSelected = date === selected;
            return (
              <Pressable
                key={date}
                style={styles.column}
                onPress={() => onSelect(date)}
                accessibilityRole="button"
                accessibilityLabel={`${weekday} ${dayOfMonth}, ${day ? getMoodLevelName(day.value) : 'nothing logged'}`}
                accessibilityState={{ selected: isSelected }}
              >
                <Text
                  style={styles.weekday}
                  numberOfLines={1}
                >
                  {weekday}
                </Text>
                <View style={[styles.dateWrap, isSelected && styles.dateSelected]}>
                  <Text style={[styles.date, date === today && styles.dateToday]}>{dayOfMonth}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  axis: { width: AXIS_WIDTH, height: HEIGHT },
  axisEmoji: { position: 'absolute', left: 0, right: 0, fontSize: 14, lineHeight: EMOJI_HEIGHT, textAlign: 'center' },
  plot: { flex: 1, minWidth: 0, height: HEIGHT + 46 },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    pointerEvents: 'none',
  },
  // Over the chart, so a tap anywhere in a day's column opens it
  columns: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row' },
  column: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'flex-end', gap: 1 },
  weekday: { color: Colors.text.muted, fontSize: 11.5 },
  dateWrap: { minWidth: 26, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  dateSelected: { backgroundColor: Colors.border.dark },
  date: { color: Colors.text.secondary, fontSize: 12.5, fontWeight: '700' },
  dateToday: { color: Colors.cue.mood },
});
