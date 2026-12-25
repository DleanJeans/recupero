import React from 'react';
import { StyleSheet, View } from 'react-native';
import { STATS_RANGE_GAP, STATS_SIDE_INSET } from '../../../utils/stats-layout-utils';
import { BodyCard } from './body-card';
import { JournalDayCard } from './journal-day-card';

interface StatsCardsProps {
  date: string;
  /** Wide windows: Body and Journal share one row, half the width each. */
  sideBySide: boolean;
}

/** The Body and Journal cards above the goals on the Stats tab. */
export function StatsCards({ date, sideBySide }: StatsCardsProps) {
  return (
    <View style={[styles.cards, sideBySide && styles.row]}>
      <View style={sideBySide && styles.half}>
        <BodyCard />
      </View>
      <View style={sideBySide && styles.half}>
        <JournalDayCard date={date} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cards: { gap: STATS_RANGE_GAP, marginHorizontal: STATS_SIDE_INSET, marginTop: STATS_RANGE_GAP },
  row: { flexDirection: 'row', marginBottom: STATS_RANGE_GAP },
  half: { flex: 1, flexBasis: 0, minWidth: 0 },
});
