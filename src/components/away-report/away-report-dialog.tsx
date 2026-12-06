import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type LayoutChangeEvent,
  Modal,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAwayStore } from '../../store/away-store';
import { useBehaviorStore } from '../../store/behavior-store';
import { useSettingsStore } from '../../store/settings-store';
import type { NeedId } from '../../types/need';
import {
  AWAY_NEED_MIN_DROP,
  AWAY_SCROLL_STAGGER_SECONDS,
  type AwayReport,
  type AwayRowLayout,
  formatAwaySince,
  getAwayNewCravingCount,
  getAwayRankDropCount,
  getAwayRowEnd,
  getAwayTotalXpLost,
  getLevelsDropped,
  getVisibleRowKeys,
  scheduleRowStarts,
} from '../../utils/away-report-utils';
import { Colors } from '../../utils/colors';
import { formatTime } from '../../utils/time-utils';
import { Button } from '../button';
import { Text } from '../text';
import { AwayBehaviorRow } from './away-behavior-row';
import { AwayNeedRow } from './away-need-row';

/** Wait for the dialog's fade-in before the first row pops. */
const FIRST_ROW_DELAY = 0.2;

interface AwayReportDialogProps {
  report: AwayReport;
  preview: boolean;
  onOpenBehavior: (behaviorId: string) => void;
  onOpenNeed: (needId: NeedId) => void;
}

const needKey = (id: NeedId) => `n:${id}`;
const behaviorKey = (id: string) => `b:${id}`;

/** "While you were away": needs that dropped and behaviors that lost XP since the last open, animated row by row. */
export function AwayReportDialog({ report, preview, onOpenBehavior, onOpenNeed }: AwayReportDialogProps) {
  const insets = useSafeAreaInsets();
  const dismiss = useAwayStore(s => s.dismissReport);
  const allBehaviors = useBehaviorStore(s => s.behaviors);
  const popSeconds = useSettingsStore(s => s.awayPopSeconds);
  const barSeconds = useSettingsStore(s => s.awayBarSeconds);
  const hour12 = useSettingsStore(s => s.timeFormat === '12h');

  const behaviorRows = useMemo(() => {
    const byId = new Map(allBehaviors.map(behavior => [behavior.id, behavior]));
    return report.behaviors.flatMap(item => {
      const behavior = byId.get(item.behaviorId);
      return behavior ? [{ item, behavior }] : [];
    });
  }, [allBehaviors, report.behaviors]);

  const rowEnds = useMemo(() => {
    const ends: Record<string, number> = {};
    for (const item of report.needs) ends[needKey(item.needId)] = getAwayRowEnd(1, popSeconds, barSeconds);
    for (const { item } of behaviorRows) {
      ends[behaviorKey(item.behaviorId)] = getAwayRowEnd(getLevelsDropped(item), popSeconds, barSeconds);
    }
    return ends;
  }, [barSeconds, behaviorRows, popSeconds, report.needs]);
  const rowCount = Object.keys(rowEnds).length;

  const openedAt = useRef(Date.now());
  const layouts = useRef(new Map<string, AwayRowLayout>());
  const [layoutCount, setLayoutCount] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);
  const scrollTop = useRef(0);
  const nextSlot = useRef(0);
  const [starts, setStarts] = useState<Record<string, number>>({});
  const [clock, setClock] = useState(0);

  const now = useCallback(() => (Date.now() - openedAt.current) / 1000, []);

  const onRowLayout = useCallback((key: string, event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    const had = layouts.current.has(key);
    layouts.current.set(key, { key, y, height });
    if (!had) setLayoutCount(count => count + 1);
  }, []);

  const startVisibleRows = useCallback(
    (from: number, gap: number) => {
      if (viewportHeight <= 0) return;
      const visible = getVisibleRowKeys([...layouts.current.values()], scrollTop.current, viewportHeight);
      setStarts(current => {
        const fresh = visible.filter(key => current[key] == null);
        if (fresh.length === 0) return current;
        const scheduled = scheduleRowStarts(current, fresh, Math.max(from, nextSlot.current), gap);
        nextSlot.current = scheduled.next;
        return scheduled.starts;
      });
    },
    [viewportHeight],
  );

  // First screenful: rows pop one after another, a pop's length apart.
  const initialized = useRef(false);
  useEffect(() => {
    if (initialized.current || viewportHeight <= 0 || layoutCount < rowCount) return;
    initialized.current = true;
    startVisibleRows(popSeconds > 0 || barSeconds > 0 ? FIRST_ROW_DELAY : 0, popSeconds);
  }, [barSeconds, layoutCount, popSeconds, rowCount, startVisibleRows, viewportHeight]);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollTop.current = event.nativeEvent.contentOffset.y;
      if (initialized.current) startVisibleRows(now(), Math.min(AWAY_SCROLL_STAGGER_SECONDS, popSeconds));
    },
    [now, popSeconds, startVisibleRows],
  );

  // One clock for every row, running only while some row is still animating.
  useEffect(() => {
    const endAll = Math.max(0, ...Object.entries(starts).map(([key, start]) => start + (rowEnds[key] ?? 0)));
    let frame = 0;
    const tick = () => {
      const t = now();
      setClock(t);
      if (t < endAll) frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [now, rowEnds, starts]);

  /** Row time, held still before its start and after its end so finished rows stop re-rendering. */
  const rowTime = (key: string) => {
    const start = starts[key];
    if (start == null || clock < start) return -1;
    return Math.min(clock - start, rowEnds[key] ?? 0);
  };

  const close = (then?: () => void) => {
    dismiss();
    then?.();
  };

  const xpLost = getAwayTotalXpLost(report);
  const rankDrops = getAwayRankDropCount(report);
  const newCravings = getAwayNewCravingCount(report);

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => close()}
    >
      <View style={[styles.overlay, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.dialog}>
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
                {preview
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
          <View style={styles.chips}>
            {xpLost > 0 && <Chip text={`−${xpLost.toLocaleString()} XP`} />}
            {rankDrops > 0 && (
              <Chip
                caret
                text={`${rankDrops} rank ${rankDrops === 1 ? 'drop' : 'drops'}`}
              />
            )}
            {newCravings > 0 && <Chip text={`${newCravings} new ${newCravings === 1 ? 'craving' : 'cravings'}`} />}
          </View>
          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            onLayout={event => setViewportHeight(event.nativeEvent.layout.height)}
            onScroll={onScroll}
            scrollEventThrottle={32}
          >
            {report.needs.length > 0 && (
              <SectionHeader
                title="NEEDS"
                detail={`down ${AWAY_NEED_MIN_DROP}% or more`}
              />
            )}
            {report.needs.map(item => {
              const key = needKey(item.needId);
              return (
                <View
                  key={key}
                  onLayout={event => onRowLayout(key, event)}
                >
                  <AwayNeedRow
                    item={item}
                    t={rowTime(key)}
                    popSeconds={popSeconds}
                    barSeconds={barSeconds}
                    onPress={() => close(() => onOpenNeed(item.needId))}
                  />
                </View>
              );
            })}
            {behaviorRows.length > 0 && (
              <SectionHeader
                title="BEHAVIORS"
                detail={`${behaviorRows.length} decayed`}
              />
            )}
            {behaviorRows.map(({ item, behavior }) => {
              const key = behaviorKey(item.behaviorId);
              return (
                <View
                  key={key}
                  onLayout={event => onRowLayout(key, event)}
                >
                  <AwayBehaviorRow
                    item={item}
                    behavior={behavior}
                    t={rowTime(key)}
                    popSeconds={popSeconds}
                    barSeconds={barSeconds}
                    onPress={() => close(() => onOpenBehavior(item.behaviorId))}
                  />
                </View>
              );
            })}
          </ScrollView>
          <View style={styles.footer}>
            <Button
              variant="primary"
              onPress={() => close()}
            >
              Got it
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Chip({ text, caret }: { text: string; caret?: boolean }) {
  return (
    <View style={styles.chip}>
      {caret && (
        <Ionicons
          name="caret-down"
          size={11}
          color={Colors.type.undesirable}
        />
      )}
      <Text
        style={styles.chipText}
        numberOfLines={1}
      >
        {text}
      </Text>
    </View>
  );
}

function SectionHeader({ title, detail }: { title: string; detail: string }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text
        style={styles.sectionDetail}
        numberOfLines={1}
      >
        {detail}
      </Text>
    </View>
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 4 },
  chip: {
    height: 28,
    borderRadius: 14,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(248,113,113,0.13)',
  },
  chipText: { color: Colors.type.undesirable, fontSize: 13, fontWeight: '700' },
  list: { flexGrow: 0, flexShrink: 1 },
  listContent: { paddingHorizontal: 12, paddingBottom: 4 },
  section: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: 4,
    paddingTop: 12,
    paddingBottom: 8,
  },
  sectionTitle: { color: Colors.text.faint, fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  sectionDetail: { color: Colors.text.faint, fontSize: 12 },
  footer: { padding: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#262626' },
});
