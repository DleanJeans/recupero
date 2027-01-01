import { useNavigation } from '@react-navigation/native';
import React, { useMemo, useRef } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CueSectionLabel } from '../../components/cues/cue-section-label';
import { NeedLineChart } from '../../components/needs/charts/need-line-chart';
import { FitbitConnectRow } from '../../components/needs/fitbit-connect-row';
import { ScreenFrame } from '../../components/screen-frame';
import { ScreenTitleIcon } from '../../components/sidebar/screen-title-icon';
import { Text } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { useAdenosine } from '../../hooks/use-adenosine';
import { useAdenosineGraphPlay } from '../../hooks/use-adenosine-graph-play';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { useAdenosineStore } from '../../store/adenosine-store';
import {
  ADENOSINE_LOOKBACK_CHOICES,
  describeAdenosineData,
  formatShortDate,
  formatSleepDay,
  getChartStart,
  getDayStarts,
} from '../../utils/adenosine-utils';
import {
  describeHoursPerDay,
  getChangePerUnit,
  getGapBridges,
  movingAverageTrend,
  splitAtBreaks,
} from '../../utils/chart-utils';
import { Colors } from '../../utils/colors';
import { formatLookback } from '../../utils/lookback-ruler-utils';
import { PANEL_EXTRA_ROWS } from '../../utils/need-utils';
import { AdenosineHowItWorks } from './components/adenosine-how-it-works';
import { AdenosineNowCard } from './components/adenosine-now-card';
import { AdenosineSettingsCard } from './components/adenosine-settings-card';
import { AdenosineSleepsCard } from './components/adenosine-sleeps-card';

const MS_PER_DAY = 24 * 3_600_000;
const LABEL_INSET_MS = 3 * 3_600_000;
/** Up to this look-back the chart names each day and shades each sleep; longer ones get a few dates. */
const DAY_NAME_MAX_DAYS = 7;
const SHADE_MAX_DAYS = 30;
const DATE_LABELS = 4;
/** The jagged real line, dimmed so the trend curve stands out. */
const RAW_LINE_COLOR = '#7a5c13';
/** A rising trend means getting sleepier. */
const TREND_COLORS = { up: Colors.type.undesirable, down: Colors.type.desirable, flat: Colors.text.muted };

/** Adenosine (sleep pressure): buildup now, buildup vs sleep over the look-back window, recent sleeps, and how it's counted. */
export function AdenosineScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const adenosine = useAdenosine();
  const maxHours = useAdenosineStore(state => state.maxHours);
  const lookbackDays = useAdenosineStore(state => state.lookbackDays);
  const chartTitle =
    ADENOSINE_LOOKBACK_CHOICES.find(choice => choice.days === lookbackDays)?.title ??
    `Last ${formatLookback(lookbackDays)}`;
  const scrollRef = useRef<ScrollView>(null);
  const howY = useRef(0);
  const howRef = useRef<View>(null);
  const panesY = useRef(0);
  const graphRef = useRef<View>(null);
  const graphLayout = useRef({ y: 0, height: 0 });
  const viewHeight = useRef(0);
  const wide = useIsWide();
  const landscape = useIsLandscape();
  // Wide windows: Now and Sleeps on the left; the chart, settings and How it works on the right.
  const twoPane = landscape;
  const { label } = PANEL_EXTRA_ROWS.adenosine;
  const { now, points, sleeps } = adenosine;
  const from = now - lookbackDays * MS_PER_DAY;

  const chart = useMemo(() => {
    const shown = points.filter(point => point.ts >= from);
    const before = [...points].reverse().find(point => point.ts < from);
    const next = points.find(point => point.ts >= from);
    // Start the line at the left edge, part-way along the segment that crosses it.
    if (before && next && !next.afterGap) {
      const share = (from - before.ts) / (next.ts - before.ts);
      shown.unshift({ ts: from, hours: before.hours + (next.hours - before.hours) * share });
    }
    // No sleep logged before the first point, so the chart starts where the data does (no empty gap at the left).
    const start = getChartStart(from, shown[0]?.ts);
    const top = Math.max(maxHours + 4, ...shown.map(point => point.hours));
    const linePoints = shown.map(point => ({ x: point.ts, y: point.hours, breakBefore: point.afterGap }));
    // Each side of a gap is averaged on its own.
    const trend = splitAtBreaks(linePoints).flatMap(part =>
      movingAverageTrend(part, MS_PER_DAY).map((point, i) => ({ ...point, breakBefore: i === 0 })),
    );
    const unlogged = getGapBridges(trend);
    const perDay = getChangePerUnit(trend, MS_PER_DAY);
    // Label by what is shown: with little data in a long look-back, dates would repeat.
    const shownDays = (now - start) / MS_PER_DAY;
    return {
      start,
      series: [
        { key: 'buildup', color: RAW_LINE_COLOR, points: linePoints, width: 1.5 },
        { key: 'trend', color: Colors.type.neutral, points: trend, width: 3 },
        // Days with no sleep logged: dotted across, so the graph doesn't look broken.
        { key: 'unlogged', color: Colors.type.neutral, points: unlogged, width: 2, dotted: true },
      ],
      perDay: perDay == null ? undefined : describeHoursPerDay(perDay),
      hasGaps: unlogged.length > 0,
      yMax: Math.ceil(top / 4) * 4,
      // Sleep bands only while they're wide enough to see.
      shade:
        lookbackDays <= SHADE_MAX_DAYS
          ? sleeps
              .filter(sleep => sleep.end > start)
              .map(sleep => ({ from: Math.max(start, sleep.start), to: sleep.end }))
          : undefined,
      xLabels:
        shownDays <= DAY_NAME_MAX_DAYS
          ? // Each day's name at its noon, kept inside the chart for the first and last (part) days.
            getDayStarts(start, now).map(ts => ({
              x: Math.min(now - LABEL_INSET_MS, Math.max(start + LABEL_INSET_MS, ts + MS_PER_DAY / 2)),
              label: formatSleepDay(ts),
            }))
          : Array.from({ length: DATE_LABELS }, (_, i) => {
              const x = start + ((now - start) * (i + 0.5)) / DATE_LABELS;
              return { x, label: formatShortDate(x) };
            }),
    };
  }, [points, sleeps, from, now, maxHours, lookbackDays]);

  const scrollToGraph = () => {
    if (Platform.OS === 'web') {
      (graphRef.current as unknown as HTMLElement | null)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const { y, height } = graphLayout.current;
    const middle = (twoPane ? panesY.current : 0) + y + height / 2;
    scrollRef.current?.scrollTo({ y: Math.max(0, middle - viewHeight.current / 2), animated: true });
  };
  const { reveal, replayLastNight, playFromLeft, onSyncPress, onTouch } = useAdenosineGraphPlay({
    sleeps,
    start: chart.start,
    end: now,
    scrollToGraph,
  });

  const chartBlock = (
    <>
      {chart.series[0].points.length > 1 && (
        <>
          <View style={styles.chartHeader}>
            <CueSectionLabel>{chartTitle}</CueSectionLabel>
            {chart.perDay && (
              <Text
                style={[styles.perDay, { color: TREND_COLORS[chart.perDay.direction] }]}
                numberOfLines={1}
              >
                {chart.perDay.text}
              </Text>
            )}
          </View>
          <View
            ref={graphRef}
            style={styles.card}
            onLayout={event => {
              graphLayout.current = event.nativeEvent.layout;
            }}
          >
            <Pressable
              onPress={replayLastNight}
              accessibilityRole="button"
              accessibilityLabel="Replay last night on the graph"
            >
              <NeedLineChart
                xMin={chart.start}
                xMax={now}
                yMin={0}
                yMax={chart.yMax}
                height={140}
                series={chart.series}
                guideY={maxHours}
                guideColor={Colors.type.undesirable}
                shade={chart.shade}
                xLabels={chart.xLabels}
                reveal={reveal}
              />
            </Pressable>
            <Text style={styles.chartHint}>
              Shaded = asleep · dashed line = max · bright line = daily trend
              {chart.hasGaps && ' · dotted = no sleep logged'}
            </Text>
          </View>
        </>
      )}
    </>
  );
  const settingsBlock = (
    <AdenosineSettingsCard
      dataNote={describeAdenosineData(adenosine, formatShortDate)}
      onPlayGraph={playFromLeft}
    />
  );
  const sleepsBlock = (
    <>
      {sleeps.length > 0 && <CueSectionLabel>Sleeps</CueSectionLabel>}
      <AdenosineSleepsCard sleeps={sleeps} />
    </>
  );
  const howBlock = (
    <>
      <View
        ref={howRef}
        onLayout={event => {
          howY.current = event.nativeEvent.layout.y;
        }}
      >
        <CueSectionLabel>How it works</CueSectionLabel>
      </View>
      <AdenosineHowItWorks />
      {!twoPane && <FitbitConnectRow onSyncPress={onSyncPress} />}
    </>
  );

  return (
    <ScreenFrame
      onClose={() => navigation.goBack()}
      headerContent={
        <>
          <ScreenTitleIcon id="adenosine" />
          <Text
            style={styles.title}
            numberOfLines={1}
          >
            {label}
          </Text>
        </>
      }
      rightContent={
        <Pressable
          onPress={() => {
            // Web only re-runs onLayout on a size change, not when content above moves: ask the element itself.
            if (Platform.OS === 'web') {
              (howRef.current as unknown as HTMLElement | null)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              return;
            }
            scrollRef.current?.scrollTo({
              y: Math.max(0, (twoPane ? panesY.current : 0) + howY.current - 8),
              animated: true,
            });
          }}
          hitSlop={8}
          accessibilityRole="button"
          style={styles.linkButton}
        >
          <Text
            style={styles.link}
            numberOfLines={1}
          >
            How it works
          </Text>
        </Pressable>
      }
    >
      <ScrollView
        ref={scrollRef}
        onLayout={event => {
          viewHeight.current = event.nativeEvent.layout.height;
        }}
        // A wheel or the keyboard scrolls without a touch.
        onScroll={onTouch}
        scrollEventThrottle={100}
        // Sees every touch and takes none.
        onStartShouldSetResponderCapture={() => {
          onTouch();
          return false;
        }}
        contentContainerStyle={[
          styles.content,
          wideContentStyle(wide, undefined, landscape),
          { paddingBottom: 32 + insets.bottom },
        ]}
      >
        {twoPane ? (
          <View
            style={styles.panes}
            onLayout={event => {
              panesY.current = event.nativeEvent.layout.y;
            }}
          >
            <View style={styles.pane}>
              <AdenosineNowCard adenosine={adenosine} />
              <FitbitConnectRow onSyncPress={onSyncPress} />
              {sleepsBlock}
            </View>
            <View style={styles.pane}>
              {chartBlock}
              {settingsBlock}
              {howBlock}
            </View>
          </View>
        ) : (
          <>
            <AdenosineNowCard adenosine={adenosine} />
            {sleepsBlock}
            {chartBlock}
            {settingsBlock}
            {howBlock}
          </>
        )}
      </ScrollView>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 8,
    paddingHorizontal: 16,
  },
  panes: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 20,
  },
  pane: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    gap: 8,
  },
  linkButton: { paddingHorizontal: 8, flexShrink: 0 },
  title: {
    flex: 1,
    color: Colors.text.primary,
    fontSize: 17,
    fontWeight: '700',
  },
  link: { color: '#93c5fd', fontSize: 14, fontWeight: '700' },
  card: {
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    padding: 12,
    gap: 6,
  },
  chartHeader: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 },
  perDay: { fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'], paddingHorizontal: 4 },
  chartHint: { color: Colors.text.faint, fontSize: 11 },
});
