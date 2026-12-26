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
import { useBehaviorStore } from '../../store/behavior-store';
import { useSettingsStore } from '../../store/settings-store';
import type { NeedId } from '../../types/need';
import {
  AWAY_NEED_MIN_DROP,
  AWAY_SCROLL_STAGGER_SECONDS,
  type AwayReport,
  type AwayRowLayout,
  countRowsBelow,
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
import { AwayCooledRow } from './away-cooled-row';
import { AwayDecaySoonSection } from './away-decay-soon-section';
import { AwayNeedRow } from './away-need-row';

/** Wait for the screen's fade-in before the first row pops. */
const FIRST_ROW_DELAY = 0.2;

const needKey = (id: NeedId) => `n:${id}`;
const behaviorKey = (id: string) => `b:${id}`;
const cooledKey = (id: string) => `c:${id}`;

interface AwayReportBodyProps {
  report: AwayReport;
  onOpenBehavior: (behaviorId: string) => void;
  onOpenNeed: (needId: NeedId) => void;
  onStartTimer: (behaviorId: string) => void;
  /** Rows still below the visible area (0 once scrolled to the end). */
  onMoreBelowChange?: (count: number) => void;
}

/** Chips and the animated need/behavior rows of one report. Remount (new key) to replay the animation. */
export function AwayReportBody({
  report,
  onOpenBehavior,
  onOpenNeed,
  onStartTimer,
  onMoreBelowChange,
}: AwayReportBodyProps) {
  const allBehaviors = useBehaviorStore(s => s.behaviors);
  const popSeconds = useSettingsStore(s => s.awayPopSeconds);
  const barSeconds = useSettingsStore(s => s.awayBarSeconds);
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

  const cooledRows = useMemo(() => {
    const byId = new Map(allBehaviors.map(behavior => [behavior.id, behavior]));
    return (report.cooled ?? []).flatMap(item => {
      const behavior = byId.get(item.behaviorId);
      return behavior ? [{ item, behavior }] : [];
    });
  }, [allBehaviors, report.cooled]);

  const rowEnds = useMemo(() => {
    const ends: Record<string, number> = {};
    for (const { item } of cooledRows) ends[cooledKey(item.behaviorId)] = getAwayRowEnd(0, popSeconds, barSeconds);
    for (const item of report.needs) ends[needKey(item.needId)] = getAwayRowEnd(1, popSeconds, barSeconds);
    for (const { item } of behaviorRows) {
      ends[behaviorKey(item.behaviorId)] = getAwayRowEnd(getLevelsDropped(item), popSeconds, barSeconds);
    }
    return ends;
  }, [barSeconds, behaviorRows, cooledRows, popSeconds, report.needs]);
  const rowCount = Object.keys(rowEnds).length;

  const openedAt = useRef(Date.now());
  const layouts = useRef(new Map<string, AwayRowLayout>());
  const [layoutCount, setLayoutCount] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);
  const scrollTop = useRef(0);
  const [scrollY, setScrollY] = useState(0);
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

  // "Decaying soon" rows count for the "x more" hint too, though they don't pop with the rows above
  const soonLayouts = useRef(new Map<string, AwayRowLayout>());
  const soonTop = useRef(0);
  const [soonCount, setSoonCount] = useState(0);
  const onSoonRowLayout = useCallback((key: string, y: number, height: number) => {
    const had = soonLayouts.current.get(key);
    if (had?.y === y && had.height === height) return;
    soonLayouts.current.set(key, { key, y, height });
    setSoonCount(count => count + 1);
  }, []);
  const onSoonLayout = useCallback((event: LayoutChangeEvent) => {
    soonTop.current = event.nativeEvent.layout.y;
    setSoonCount(count => count + 1);
  }, []);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollTop.current = event.nativeEvent.contentOffset.y;
      setScrollY(scrollTop.current);
      if (initialized.current) startVisibleRows(now(), Math.min(AWAY_SCROLL_STAGGER_SECONDS, popSeconds));
    },
    [now, popSeconds, startVisibleRows],
  );

  useEffect(() => {
    if (!onMoreBelowChange) return;
    if (viewportHeight <= 0) return onMoreBelowChange(0);
    const soonKeys = new Set(decaySoon.map(item => item.behavior.id));
    const soon = [...soonLayouts.current.values()]
      .filter(row => soonKeys.has(row.key))
      .map(row => ({ ...row, y: row.y + soonTop.current }));
    onMoreBelowChange(countRowsBelow([...layouts.current.values(), ...soon], scrollY, viewportHeight));
  }, [decaySoon, layoutCount, onMoreBelowChange, scrollY, soonCount, viewportHeight]);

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
            onLayout={event => setViewportHeight(event.nativeEvent.layout.height)}
            onScroll={onScroll}
            scrollEventThrottle={32}
          >
            <View onLayout={onSoonLayout}>
              <AwayDecaySoonSection
                items={decaySoon}
                delaySeconds={FIRST_ROW_DELAY}
                popSeconds={popSeconds}
                onOpenBehavior={onOpenBehavior}
                onRowLayout={onSoonRowLayout}
              />
            </View>
          </ScrollView>
        )}
      </View>
    );
  }

  return (
    <>
      <View style={styles.chips}>
        {cooledRows.length > 0 && (
          <Chip
            tone="green"
            text={`${cooledRows.length} cooled down`}
          />
        )}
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
            tone="amber"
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
        {cooledRows.length > 0 && (
          <SectionHeader
            title="COOLED DOWN"
            detail="newest first"
            color={Colors.type.desirable}
          />
        )}
        {cooledRows.map(({ item, behavior }) => {
          const key = cooledKey(item.behaviorId);
          return (
            <View
              key={key}
              onLayout={event => onRowLayout(key, event)}
            >
              <AwayCooledRow
                item={item}
                behavior={behavior}
                t={rowTime(key)}
                popSeconds={popSeconds}
                barSeconds={barSeconds}
                onPress={() => onOpenBehavior(item.behaviorId)}
                onStartTimer={() => onStartTimer(item.behaviorId)}
              />
            </View>
          );
        })}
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
        <View onLayout={onSoonLayout}>
          <AwayDecaySoonSection
            items={decaySoon}
            delaySeconds={FIRST_ROW_DELAY + rowCount * popSeconds}
            popSeconds={popSeconds}
            onOpenBehavior={onOpenBehavior}
            onRowLayout={onSoonRowLayout}
          />
        </View>
      </ScrollView>
    </>
  );
}

const CHIP_COLORS = {
  red: { bg: 'rgba(248,113,113,0.13)', fg: Colors.type.undesirable },
  amber: { bg: `${Colors.cooldown.yellow}24`, fg: Colors.cooldown.yellow },
  green: { bg: `${Colors.type.desirable}22`, fg: Colors.type.desirable },
} as const;

function Chip({ text, caret, tone = 'red' }: { text: string; caret?: boolean; tone?: keyof typeof CHIP_COLORS }) {
  const { bg, fg } = CHIP_COLORS[tone];
  return (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      {caret && (
        <Ionicons
          name="caret-down"
          size={11}
          color={Colors.type.undesirable}
        />
      )}
      <Text
        style={[styles.chipText, { color: fg }]}
        numberOfLines={1}
      >
        {text}
      </Text>
    </View>
  );
}

function SectionHeader({ title, detail, color }: { title: string; detail: string; color?: string }) {
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, color != null && { color }]}>{title}</Text>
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
  },
  chipText: { fontSize: 13, fontWeight: '700' },
  list: { flex: 1 },
  listContent: { paddingHorizontal: 12, paddingBottom: 12 },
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
  empty: { flex: 1, alignItems: 'center', gap: 8, paddingVertical: 32 },
  emptyText: { color: Colors.text.muted, fontSize: 14 },
  emptyCompact: { paddingTop: 16, paddingBottom: 0 },
  emptyList: { alignSelf: 'stretch', marginTop: 8 },
});
