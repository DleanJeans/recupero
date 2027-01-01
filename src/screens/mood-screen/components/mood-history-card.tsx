import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { CueSegmentedControl } from '../../../components/cues/cue-segmented-control';
import { Text } from '../../../components/text';
import type { MoodData } from '../../../hooks/use-mood-data';
import { Colors } from '../../../utils/colors';
import {
  getMoodLevelColor,
  getMoodLevelName,
  getMoodPeriod,
  MOOD_LEVELS,
  type MoodView,
} from '../../../utils/mood-utils';
import { MoodMonthGrid } from './mood-month-grid';
import { MoodSection } from './mood-section';
import { MoodWeekChart } from './mood-week-chart';
import { MoodYearRow } from './mood-year-row';

const VIEWS: ReadonlyArray<{ value: MoodView; label: string }> = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
];

const HINTS: Record<MoodView, string> = {
  week: "Dots are your logs. The line is each day's average.",
  month: 'Each day shows its average. Tap one to open it.',
  year: 'One square per day. Tap one to open it.',
};

interface MoodHistoryCardProps {
  data: MoodData;
  selected: string;
  onSelect: (date: string) => void;
}

/** Your moods by week, month or year. */
export function MoodHistoryCard({ data, selected, onSelect }: MoodHistoryCardProps) {
  const [view, setView] = useState<MoodView>('week');
  const [offset, setOffset] = useState(0);
  const { days, today, checkIns } = data;
  const firstDate = checkIns.length > 0 ? [...days.keys()][0] : undefined;
  const { title, hasEarlier } = getMoodPeriod(view, today, offset, firstDate);
  const year = Number(today.slice(0, 4)) - offset;

  const changeView = (next: MoodView) => {
    setView(next);
    setOffset(0);
  };

  return (
    <MoodSection>
      <CueSegmentedControl
        value={view}
        options={VIEWS}
        onChange={changeView}
        fit
      />
      <View style={styles.nav}>
        <Button
          variant="icon"
          disabled={!hasEarlier}
          onPress={() => setOffset(value => value + 1)}
          accessibilityLabel="Earlier"
        >
          <Ionicons
            name="chevron-back"
            size={20}
            color={Colors.text.primary}
          />
        </Button>
        <Text style={styles.title}>{title}</Text>
        <Button
          variant="icon"
          disabled={offset === 0}
          onPress={() => setOffset(value => Math.max(0, value - 1))}
          accessibilityLabel="Later"
        >
          <Ionicons
            name="chevron-forward"
            size={20}
            color={Colors.text.primary}
          />
        </Button>
      </View>

      {view === 'week' ? (
        <MoodWeekChart
          data={data}
          offset={offset}
          selected={selected}
          onSelect={onSelect}
        />
      ) : view === 'month' ? (
        <MoodMonthGrid
          data={data}
          offset={offset}
          selected={selected}
          onSelect={onSelect}
        />
      ) : (
        <View style={styles.year}>
          {Array.from({ length: 12 }, (_, month) => (
            <MoodYearRow
              // biome-ignore lint/suspicious/noArrayIndexKey: months are positional
              key={month}
              year={year}
              month={month}
              days={days}
              today={today}
              selected={selected.startsWith(`${year}-${String(month + 1).padStart(2, '0')}-`) ? selected : undefined}
              onSelect={onSelect}
            />
          ))}
        </View>
      )}

      {view !== 'week' ? (
        <View style={styles.legend}>
          {MOOD_LEVELS.map(level => (
            <View
              key={level}
              style={styles.legendItem}
            >
              <View style={[styles.swatch, { backgroundColor: getMoodLevelColor(level) }]} />
              <Text style={styles.hint}>{getMoodLevelName(level)}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <Text style={styles.hint}>{HINTS[view]}</Text>
    </MoodSection>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: -4 },
  title: { color: Colors.text.primary, fontSize: 15, fontWeight: '700' },
  year: { gap: 4 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  swatch: { width: 11, height: 11, borderRadius: 3 },
  hint: { color: Colors.text.muted, fontSize: 12.5 },
});
