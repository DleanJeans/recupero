import React, { useCallback, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from '../../components/safe-area-view';
import { TabHeader } from '../../components/tab-header';
import { WideContainer } from '../../components/wide-container';
import { useDeferredComputation } from '../../hooks/use-deferred-computation';
import { useBehaviorStore } from '../../store/behavior-store';
import { useScreenUiStore } from '../../store/screen-ui-store';
import { useSettingsStore } from '../../store/settings-store';
import {
  getAllDailyMetadataTotals,
  getBehaviorLogsForDate,
  getDailyMetadataContributions,
} from '../../utils/behavior-utils';
import { getCalendarStarMetrics } from '../../utils/calendar-metrics';
import { Colors } from '../../utils/colors';
import { toDateString } from '../../utils/date-utils';
import { MONTHLY_GOAL_DAYS, WEEKLY_GOAL_DAYS } from '../../utils/weekly-goal-utils';
import { DateNavigationRow } from '../components/date-navigation-row';
import { BodyCard } from './components/body-card';
import { JournalDayCard } from './components/journal-day-card';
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

  const calendarDayMetrics = useDeferredComputation(
    () => getCalendarStarMetrics(behaviors, tasks, dayCutoffHour),
    [behaviors, dayCutoffHour, tasks],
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

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <TabHeader title="Stats" />

      <WideContainer style={styles.body}>
        <DateNavigationRow
          selectedDate={selectedDate}
          maxDate={todayStr}
          dayMetrics={calendarDayMetrics}
          dayMetricType="stars"
          nextDisabled={isToday}
          onSelect={setSelectedDate}
          onPrevious={goToPrevDay}
          onNext={goToNextDay}
        />

        <BodyCard />
        <JournalDayCard date={selectedDate} />
        <MetadataRangeSelector />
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
});
