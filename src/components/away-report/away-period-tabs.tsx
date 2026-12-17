import React from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { AWAY_WINDOW_PERIODS, type AwayPeriod } from '../../utils/away-report-utils';
import { Colors } from '../../utils/colors';
import { Text } from '../text';

interface AwayPeriodTabsProps {
  value: AwayPeriod;
  /** "Last opened (13m)", or undefined to leave that tab out (no report yet). */
  lastLabel?: string;
  onChange: (period: AwayPeriod) => void;
}

/** Scrollable segmented tabs: since the last open, then fixed windows from 1 hour to 1 month. */
export function AwayPeriodTabs({ value, lastLabel, onChange }: AwayPeriodTabsProps) {
  const tabs: { period: AwayPeriod; label: string }[] = [
    ...(lastLabel ? [{ period: 'last' as const, label: lastLabel }] : []),
    ...AWAY_WINDOW_PERIODS.map(period => ({ period, label: period })),
  ];
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.row}
    >
      {tabs.map(tab => {
        const selected = tab.period === value;
        return (
          <Pressable
            key={tab.period}
            onPress={() => onChange(tab.period)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={[styles.tab, selected && styles.tabSelected]}
          >
            <Text
              style={[styles.label, selected && styles.labelSelected]}
              numberOfLines={1}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 0, minHeight: 32, marginTop: 12 },
  row: { paddingHorizontal: 18, gap: 6 },
  tab: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    justifyContent: 'center',
    backgroundColor: Colors.bg.input,
  },
  tabSelected: { backgroundColor: Colors.text.primary },
  label: { color: Colors.text.light, fontSize: 13, fontWeight: '700' },
  labelSelected: { color: Colors.bg.black },
});
