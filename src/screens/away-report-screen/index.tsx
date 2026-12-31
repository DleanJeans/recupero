import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AwayPeriodTabs } from '../../components/away-report/away-period-tabs';
import { AwayReportBody } from '../../components/away-report/away-report-body';
import { Button } from '../../components/button';
import { Text } from '../../components/text';
import { DEFAULT_ROUTE } from '../../data/sidebar-screens';
import { buildAwayWindowReport } from '../../hooks/use-away-report';
import { useIsWide } from '../../hooks/use-wide-layout';
import { useAwayStore } from '../../store/away-store';
import { useSettingsStore } from '../../store/settings-store';
import { useTimerStore } from '../../store/timer-store';
import type { RootStackParamList } from '../../types/navigation';
import type { NeedId } from '../../types/need';
import {
  AWAY_PERIOD_MS,
  type AwayPeriod,
  formatAwayShortDuration,
  formatAwaySince,
} from '../../utils/away-report-utils';
import { Colors } from '../../utils/colors';
import { formatTime } from '../../utils/time-utils';
import { NARROW_CONTENT_MAX } from '../../utils/wide-layout-utils';

/** "While you were away": what cooled down, needs that dropped and behaviors that lost XP, since the last open or
 *  over a time tab. */
export function AwayReportScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const lastReport = useAwayStore(s => s.lastReport);
  // Kept here so the sample stays after the store lets go of it (when another screen opens on top).
  const [previewReport] = useState(() => useAwayStore.getState().previewReport);
  const hour12 = useSettingsStore(s => s.timeFormat === '12h');
  const [moreBelow, setMoreBelow] = useState(0);
  const [period, setPeriod] = useState<AwayPeriod>(lastReport ? 'last' : '1d');

  // Leaving (or opening something on top) lets waiting rank-ups show.
  useFocusEffect(useCallback(() => () => useAwayStore.getState().dismissReport(), []));

  const report = useMemo(() => {
    if (previewReport) return previewReport;
    if (period === 'last' && lastReport) return lastReport;
    return buildAwayWindowReport(AWAY_PERIOD_MS[period === 'last' ? '1d' : period]);
  }, [lastReport, period, previewReport]);

  const close = () => (navigation.canGoBack() ? navigation.goBack() : navigation.replace(DEFAULT_ROUTE));
  const openNeed = (needId: NeedId) =>
    needId === 'tidiness' ? navigation.navigate('Tidiness') : navigation.navigate('Need', { needId });
  const startTimer = (behaviorId: string) => {
    useTimerStore.getState().start(behaviorId);
    navigation.navigate('Timer');
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.column}>
        <View style={styles.header}>
          <View style={styles.headerIcon}>
            <Ionicons
              name="trending-down"
              size={22}
              color={Colors.type.undesirable}
            />
          </View>
          <View style={styles.headerText}>
            <Text
              style={styles.title}
              numberOfLines={1}
            >
              While you were away
            </Text>
            <Text
              style={styles.subtitle}
              numberOfLines={1}
            >
              {previewReport
                ? 'Preview with sample numbers'
                : formatAwaySince(report.since, Date.now(), formatTime(report.since, hour12))}
            </Text>
          </View>
          <Button
            variant="icon"
            onPress={close}
            accessibilityLabel="Close"
          >
            <Ionicons
              name="close"
              size={22}
              color={Colors.text.muted}
            />
          </Button>
        </View>
        {!previewReport && (
          <AwayPeriodTabs
            value={period}
            lastLabel={
              lastReport
                ? `Last opened (${formatAwayShortDuration((lastReport.until ?? lastReport.since) - lastReport.since)})`
                : undefined
            }
            onChange={setPeriod}
          />
        )}
        <AwayReportBody
          key={previewReport ? 'preview' : `${period}:${period === 'last' ? lastReport?.until : ''}`}
          report={report}
          onMoreBelowChange={Platform.OS === 'web' ? setMoreBelow : undefined}
          onOpenBehavior={behaviorId => navigation.navigate('BehaviorLog', { behaviorId })}
          onOpenNeed={openNeed}
          onStartTimer={startTimer}
        />
        <View style={[styles.footer, wide && styles.footerWide, { paddingBottom: 16 + insets.bottom }]}>
          {/* Wide: centred on the Got it row. Narrow: Got it fills the row, so the hint sits above it. */}
          {Platform.OS === 'web' && moreBelow > 0 && !previewReport && (
            <View
              pointerEvents="none"
              style={wide ? styles.moreHint : styles.moreHintAbove}
            >
              <Text
                style={styles.moreText}
                numberOfLines={1}
              >
                {moreBelow} more
              </Text>
              <Ionicons
                name="arrow-down"
                size={14}
                color={Colors.text.muted}
              />
            </View>
          )}
          <Button
            variant="primary"
            onPress={close}
          >
            Got it
          </Button>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  column: { flex: 1, width: '100%', maxWidth: NARROW_CONTENT_MAX, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 10, paddingLeft: 18, paddingRight: 8 },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(248,113,113,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: { flex: 1, minWidth: 0 },
  title: { color: Colors.text.primary, fontSize: 19, fontWeight: '800' },
  subtitle: { color: Colors.text.muted, fontSize: 13, marginTop: 2 },
  footer: { padding: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#262626' },
  footerWide: { alignItems: 'flex-end' },
  moreHint: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  moreHintAbove: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingBottom: 8 },
  moreText: { color: Colors.text.muted, fontSize: 13, fontWeight: '700', flexShrink: 0, minWidth: 48 },
});
