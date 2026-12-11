import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useIsWide } from '../../hooks/use-wide-layout';
import { useBehaviorStore } from '../../store/behavior-store';
import { useSettingsStore } from '../../store/settings-store';
import type { NeedId } from '../../types/need';
import {
  AWAY_NEED_MIN_DROP,
  AWAY_SCROLL_STAGGER_SECONDS,
  type AwayReport,
  type AwayRowLayout,
  getAwayNewCravingCount,
  getAwayRankDropCount,
  getAwayRowEnd,
  getAwayTotalXpLost,
  getLevelsDropped,
  getVisibleRowKeys,
  isAwayReportEmpty,
  scheduleRowStarts,
} from '../../utils/away-report-utils';
import { Colors } from '../../utils/colors';
import { getDecaySoonItems } from '../../utils/decay-soon-utils';
import { Text } from '../text';
import { AwayBehaviorRow } from './away-behavior-row';
import { AwayDecaySoonSection } from './away-decay-soon-section';
import { AwayNeedRow } from './away-need-row';

/** Wait for the dialog's fade-in before the first row pops. */
const FIRST_ROW_DELAY = 0.2;

const needKey = (id: NeedId) => `n:${id}`;
const behaviorKey = (id: string) => `b:${id}`;

interface AwayReportBodyProps {
  report: AwayReport;
  onOpenBehavior: (behaviorId: string) => void;
  onOpenNeed: (needId: NeedId) => void;
}

/** Chips and the animated need/behavior rows of one report. Remount (new key) to replay the animation. */
export function AwayReportBody({ report, onOpenBehavior, onOpenNeed }: AwayReportBodyProps) {
  const allBehaviors = useBehaviorStore(s => s.behaviors);
  const popSeconds = useSettingsStore(s => s.awayPopSeconds);
  const barSeconds = useSettingsStore(s => s.awayBarSeconds);
  const wideWindow = useIsWide();
  const dayCutoffHour = useSettingsStore(s => s.dayCutoffHour);
  const hidePrivate = useSettingsStore(s => s.hidePrivate);
  // Always from now, whatever time tab is picked.
  const decaySoon = useMemo(
    () => getDecaySoonItems(allBehaviors, Date.now(), dayCutoffHour, hidePrivate),
    [allBehaviors, dayCutoffHour, hidePrivate],
  );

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

  // Side by side only when both columns have something in them
  const wide = wideWindow && report.needs.length > 0 && (behaviorRows.length > 0 || decaySoon.length > 0);
  const xpLost = getAwayTotalXpLost(report);
  const rankDrops = getAwayRankDropCount(report);
  const newCravings = getAwayNewCravingCount(report);

  if (isAwayReportEmpty(report)) {
    return (
      <View style={[styles.empty, decaySoon.length > 0 && styles.emptyCompact]}>
        <Ionicons
          name="checkmark-circle-outline"
          size={28}
          color={Colors.type.desirable}
        />
        <Text style={styles.emptyText}>Nothing dropped in this time.</Text>
        {decaySoon.length > 0 && (
          <ScrollView
            style={[styles.list, styles.emptyList]}
            contentContainerStyle={styles.listContent}
          >
            <AwayDecaySoonSection
              items={decaySoon}
              delaySeconds={FIRST_ROW_DELAY}
              popSeconds={popSeconds}
              onOpenBehavior={onOpenBehavior}
            />
          </ScrollView>
        )}
      </View>
    );
  }

  return (
    <>
      <View style={styles.chips}>
        {xpLost > 0 && <Chip text={`−${xpLost.toLocaleString()} XP`} />}
        {rankDrops > 0 && (
          <Chip
            caret
            text={`${rankDrops} rank ${rankDrops === 1 ? 'drop' : 'drops'}`}
          />
        )}
        {newCravings > 0 && <Chip text={`${newCravings} new ${newCravings === 1 ? 'craving' : 'cravings'}`} />}
        {decaySoon.length > 0 && (
          <Chip
            amber
            text={`${decaySoon.length} decaying soon`}
          />
        )}
      </View>
      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.listContent}
        onLayout={event => setViewportHeight(event.nativeEvent.layout.height)}
        onScroll={onScroll}
        scrollEventThrottle={32}
      >
        <Columns wide={wide}>
          <Column wide={wide}>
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
                    onPress={() => onOpenNeed(item.needId)}
                  />
                </View>
              );
            })}
          </Column>
          <Column wide={wide}>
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
                    onPress={() => onOpenBehavior(item.behaviorId)}
                  />
                </View>
              );
            })}
            <AwayDecaySoonSection
              items={decaySoon}
              delaySeconds={FIRST_ROW_DELAY + rowCount * popSeconds}
              popSeconds={popSeconds}
              onOpenBehavior={onOpenBehavior}
            />
          </Column>
        </Columns>
      </ScrollView>
    </>
  );
}

/** Wide windows: Needs and Behaviors side by side. Phones keep one stack (no wrapper, so row offsets stay the same). */
function Columns({ wide, children }: { wide: boolean; children: React.ReactNode }) {
  return wide ? <View style={styles.columns}>{children}</View> : <>{children}</>;
}

function Column({ wide, children }: { wide: boolean; children: React.ReactNode }) {
  return wide ? <View style={styles.column}>{children}</View> : <>{children}</>;
}

function Chip({ text, caret, amber }: { text: string; caret?: boolean; amber?: boolean }) {
  return (
    <View style={[styles.chip, amber && styles.chipAmber]}>
      {caret && (
        <Ionicons
          name="caret-down"
          size={11}
          color={Colors.type.undesirable}
        />
      )}
      <Text
        style={[styles.chipText, amber && styles.chipTextAmber]}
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
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 4,
  },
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
  chipAmber: { backgroundColor: `${Colors.cooldown.yellow}24` },
  chipTextAmber: { color: Colors.cooldown.yellow },
  list: { flexGrow: 0, flexShrink: 1 },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: 20 },
  column: { flex: 1, flexBasis: 0, minWidth: 0 },
  listContent: { paddingHorizontal: 12, paddingBottom: 4 },
  section: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: 4,
    paddingTop: 12,
    paddingBottom: 8,
  },
  sectionTitle: {
    color: Colors.text.faint,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  sectionDetail: { color: Colors.text.faint, fontSize: 12 },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 32 },
  emptyText: { color: Colors.text.muted, fontSize: 14 },
  emptyCompact: { paddingTop: 16, paddingBottom: 0, flexShrink: 1 },
  emptyList: { alignSelf: 'stretch', marginTop: 8 },
});
