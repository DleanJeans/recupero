import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Modal, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { buildAwayWindowReport } from '../../hooks/use-away-report';
import { useIsWide } from '../../hooks/use-wide-layout';
import { useAwayStore } from '../../store/away-store';
import { useSettingsStore } from '../../store/settings-store';
import type { NeedId } from '../../types/need';
import {
  AWAY_PERIOD_MS,
  type AwayPeriod,
  formatAwayShortDuration,
  formatAwaySince,
} from '../../utils/away-report-utils';
import { Colors } from '../../utils/colors';
import { formatTime } from '../../utils/time-utils';
import { WIDE_DIALOG_MAX } from '../../utils/wide-layout-utils';
import { Button } from '../button';
import { Text } from '../text';
import { AwayPeriodTabs } from './away-period-tabs';
import { AwayReportBody } from './away-report-body';

interface AwayReportDialogProps {
  onOpenBehavior: (behaviorId: string) => void;
  onOpenNeed: (needId: NeedId) => void;
}

/** "While you were away": needs that dropped and behaviors that lost XP, since the last open or over a time tab. */
export function AwayReportDialog({ onOpenBehavior, onOpenNeed }: AwayReportDialogProps) {
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const dismiss = useAwayStore(s => s.dismissReport);
  const lastReport = useAwayStore(s => s.lastReport);
  const previewReport = useAwayStore(s => s.previewReport);
  const hour12 = useSettingsStore(s => s.timeFormat === '12h');
  const [moreBelow, setMoreBelow] = useState(0);
  const [period, setPeriod] = useState<AwayPeriod>(lastReport ? 'last' : '1d');

  const report = useMemo(() => {
    if (previewReport) return previewReport;
    if (period === 'last' && lastReport) return lastReport;
    return buildAwayWindowReport(AWAY_PERIOD_MS[period === 'last' ? '1d' : period]);
  }, [lastReport, period, previewReport]);

  const close = (then?: () => void) => {
    dismiss();
    then?.();
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => close()}
    >
      <View style={[styles.overlay, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
        <View style={[styles.dialog, wide && styles.dialogWide]}>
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
              onPress={() => close()}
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
            key={previewReport ? 'preview' : period}
            report={report}
            onMoreBelowChange={Platform.OS === 'web' ? setMoreBelow : undefined}
            onOpenBehavior={behaviorId => close(() => onOpenBehavior(behaviorId))}
            onOpenNeed={needId => close(() => onOpenNeed(needId))}
          />
          <View style={[styles.footer, wide && styles.footerWide]}>
            <Button
              variant="primary"
              onPress={() => close()}
            >
              Got it
            </Button>
            {Platform.OS === 'web' && wide && moreBelow > 0 && !previewReport && (
              <View
                pointerEvents="none"
                style={styles.moreHint}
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
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', paddingHorizontal: 14, backgroundColor: 'rgba(0,0,0,0.62)' },
  dialog: {
    maxHeight: '100%',
    backgroundColor: '#1a1a1a',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#2e2e2e',
    overflow: 'hidden',
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 16, paddingLeft: 18, paddingRight: 8 },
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
  dialogWide: { width: '100%', maxWidth: WIDE_DIALOG_MAX, alignSelf: 'center' },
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
  moreText: { color: Colors.text.muted, fontSize: 13, fontWeight: '700', flexShrink: 0, minWidth: 48 },
  footer: { padding: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#262626' },
});
