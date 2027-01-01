import React, { useCallback, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from '../../components/safe-area-view';
import { ScreenTitle } from '../../components/screen-title';
import { TabHeader } from '../../components/tab-header';
import { WideContainer } from '../../components/wide-container';
import { useDeferredComputation } from '../../hooks/use-deferred-computation';
import { useIdentityVotes } from '../../hooks/use-identity-votes';
import { useIsLandscape, useMeasuredWidth } from '../../hooks/use-wide-layout';
import { useBehaviorStore } from '../../store/behavior-store';
import { useScreenUiStore } from '../../store/screen-ui-store';
import { useSettingsStore } from '../../store/settings-store';
import {
  getAllDailyMetadataTotals,
  getBehaviorLogsForDate,
  getDailyMetadataContributions,
} from '../../utils/behavior-utils';
import { getCalendarStarMetrics, getCalendarVoteMetrics } from '../../utils/calendar-metrics';
import { Colors } from '../../utils/colors';
import { toDateString } from '../../utils/date-utils';
import {
  getStatsLayout,
  STATS_DATE_WIDTH,
  STATS_RANGE_GAP,
  STATS_RANGE_WIDTH,
  STATS_SIDE_INSET,
} from '../../utils/stats-layout-utils';
import { MONTHLY_GOAL_DAYS, WEEKLY_GOAL_DAYS } from '../../utils/weekly-goal-utils';
import { DateNavigationRow } from '../components/date-navigation-row';
import { MetadataRangeSelector } from './components/metadata-range-selector';
import { MetadataSummaryRow } from './components/metadata-summary-row';
import { WeeklyGoalList } from './components/weekly-goal-list';

export function DayScreen() {
  const behaviors = useBehaviorStore(s => s.behaviors);
  const categories = useBehaviorStore(s => s.categories);
  const tasks = useBehaviorStore(s => s.tasks);
  const dayCutoffHour = useSettingsStore(s => s.dayCutoffHour);
  const dayScreenSelectedDate = useScreenUiStore(s => s.dayScreenSelectedDate);
  const setDayScreenSelectedDate = useScreenUiStore(s => s.setDayScreenSelectedDate);
  const metadataRange = useScreenUiStore(s => s.dayScreenMetadataRange);

  const todayStr = toDateString(new Date(), dayCutoffHour);
  const selectedDate = dayScreenSelectedDate ?? todayStr;
  const setSelectedDate = useCallback(
    (date: string) => {
      setDayScreenSelectedDate(date);
    },
    [setDayScreenSelectedDate],
  );
  useEffect(() => {
    if (selectedDate > todayStr) {
      setSelectedDate(todayStr);
    }
  }, [selectedDate, setSelectedDate, todayStr]);

  // Logs for the selected date
  const dayLogs = useMemo(() => {
    return getBehaviorLogsForDate(behaviors, selectedDate, dayCutoffHour);
  }, [behaviors, dayCutoffHour, selectedDate]);

  // Metadata totals for the selected date
  const metadataTotals = useMemo(() => {
    return getAllDailyMetadataTotals(behaviors, categories, selectedDate, dayCutoffHour);
  }, [behaviors, categories, dayCutoffHour, selectedDate]);
  const metadataContributions = useMemo(() => {
    return getDailyMetadataContributions(dayLogs, categories);
  }, [categories, dayLogs]);

  const identities = useIdentityVotes();
  const calendarDayMetrics = useDeferredComputation(
    () =>
      identities.length > 0
        ? getCalendarVoteMetrics(
            identities.flatMap(({ votes }) => votes),
            dayCutoffHour,
          )
        : getCalendarStarMetrics(behaviors, tasks, dayCutoffHour),
    [behaviors, dayCutoffHour, tasks, identities],
  );
  // Navigate days
  const goToPrevDay = () => {
    const d = new Date(selectedDate + 'T12:00:00');
    d.setDate(d.getDate() - 1);
    setSelectedDate(toDateString(d));
  };

  const goToNextDay = () => {
    const d = new Date(selectedDate + 'T12:00:00');
    d.setDate(d.getDate() + 1);
    const nextStr = toDateString(d);
    if (nextStr <= todayStr) {
      setSelectedDate(nextStr);
    }
  };

  const isToday = selectedDate === todayStr;

  const landscape = useIsLandscape();
  const [width, onLayout] = useMeasuredWidth();
  const layout = getStatsLayout(landscape, width);
  const stacked = layout === 'stacked';

  const dateRow = (
    <DateNavigationRow
      selectedDate={selectedDate}
      maxDate={todayStr}
      dayMetrics={calendarDayMetrics}
      dayMetricType={identities.length > 0 ? 'votes' : 'stars'}
      nextDisabled={isToday}
      onSelect={setSelectedDate}
      onPrevious={goToPrevDay}
      onNext={goToNextDay}
      style={!stacked && styles.compactDate}
    />
  );
  const rangeSelector = <MetadataRangeSelector style={!stacked && styles.compactRange} />;

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right', 'bottom']}
    >
      <WideContainer style={styles.body}>
        <View
          style={styles.body}
          onLayout={onLayout}
        >
          {layout === 'header' ? (
            <TabHeader
              title="Stats"
              titleContent={
                <View style={styles.headerRow}>
                  <ScreenTitle style={styles.title}>Stats</ScreenTitle>
                  {dateRow}
                </View>
              }
              actions={rangeSelector}
            />
          ) : (
            <TabHeader title="Stats" />
          )}
          {layout === 'toolbar' && (
            <View style={styles.toolbar}>
              {dateRow}
              {rangeSelector}
            </View>
          )}
          {stacked && dateRow}
          {stacked && rangeSelector}
          {metadataRange !== 'day' ? (
            <WeeklyGoalList
              selectedDate={selectedDate}
              dayCount={metadataRange === 'month' ? MONTHLY_GOAL_DAYS : WEEKLY_GOAL_DAYS}
            />
          ) : (
            <MetadataSummaryRow
              totals={metadataTotals}
              contributions={metadataContributions}
            />
          )}
        </View>
      </WideContainer>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: Colors.bg.primary,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  title: { fontSize: 26, paddingHorizontal: 0 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: STATS_RANGE_GAP,
    paddingHorizontal: STATS_SIDE_INSET,
    marginBottom: STATS_RANGE_GAP,
  },
  compactDate: { width: STATS_DATE_WIDTH, paddingHorizontal: 0 },
  compactRange: { width: STATS_RANGE_WIDTH, marginHorizontal: 0, marginTop: 0, marginBottom: 0 },
});
