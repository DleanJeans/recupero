import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/button';
import { ColumnFlow } from '../../components/column-flow';
import { CueSectionLabel } from '../../components/cues/cue-section-label';
import { BodyLogSheet } from '../../components/measurements/body-log-sheet';
import { BodySettingsDialog } from '../../components/measurements/body-settings-dialog';
import { MeasurementChart, WEIGHT_COLOR } from '../../components/measurements/measurement-chart';
import { type MeasurementStat, MeasurementStats } from '../../components/measurements/measurement-stats';
import { RangeChips } from '../../components/measurements/range-chips';
import { ReadyBanner } from '../../components/measurements/ready-banner';
import { ScreenFrame } from '../../components/screen-frame';
import { ScreenTitleIcon } from '../../components/sidebar/screen-title-icon';
import { Text } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { useMinuteTick } from '../../hooks/use-minute-tick';
import { useRecoveryContext } from '../../hooks/use-recovery-context';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { useMeasurementsStore } from '../../store/measurements-store';
import type { MeasurementEntry, MeasurementRange } from '../../types/measurement';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import {
  BUILT_IN_MEASUREMENTS,
  formatChange,
  formatMeasuredAgo,
  formatMeasurement,
  getBothSidesDefs,
  getEnabledDefs,
  getLatest,
  getLoggedIds,
  getSeries,
  isTowardGoal,
  rangeStart,
  ratePerWeek,
  toDisplay,
  WEIGHT_ID,
  weeklyAverageAt,
} from '../../utils/measurement-utils';
import { describeSummary, getReadiness, type Readiness, summarizeReadiness } from '../../utils/muscle-utils';
import { formatTime } from '../../utils/time-utils';
import { MeasurementList } from './components/measurement-list';

const RANGE_LABELS: Record<MeasurementRange, string> = { 30: '30 days', 90: '3 months', 0: 'since start' };
const WEIGHT_DEF = BUILT_IN_MEASUREMENTS[0];

/** "today 7:12 AM", "yesterday 7:05 AM", "9 days ago" */
function weighedWhen(ts: number, now: number): string {
  const ago = formatMeasuredAgo(ts, now);
  return ago === 'today' || ago === 'yesterday' ? `${ago} ${formatTime(ts)}` : ago;
}

/** Body: weigh-ins with a weekly-average trend and goal line, and the tape measurements you track. */
export function MeasurementsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const entries = useMeasurementsStore(state => state.entries);
  const enabledIds = useMeasurementsStore(state => state.enabledIds);
  const customDefs = useMeasurementsStore(state => state.customDefs);
  const units = useMeasurementsStore(state => state.units);
  const goalKg = useMeasurementsStore(state => state.goalKg);
  const direction = useMeasurementsStore(state => state.goalDirection);
  const [range, setRange] = useState<MeasurementRange>(90);
  const [logging, setLogging] = useState(false);
  const [editing, setEditing] = useState<MeasurementEntry | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const now = useMinuteTick();
  const weights = useMemo(() => getSeries(entries, WEIGHT_ID), [entries]);
  const defs = useMemo(() => {
    // Arm and leg readings from before left and right keep their own row.
    const logged = [...getLoggedIds(entries)].filter(id => enabledIds.includes(id));
    return [...getEnabledDefs(enabledIds, customDefs), ...getBothSidesDefs(logged, customDefs)];
  }, [entries, enabledIds, customDefs]);
  const latest = getLatest(weights);
  const from = rangeStart(range, now, weights);
  const average = weeklyAverageAt(weights, now);
  const rate = ratePerWeek(weights, from);
  const { ctx: recovery, active: recoveryOn } = useRecoveryContext();
  const readiness = useMemo(() => {
    if (!recoveryOn) return undefined;
    const result: Record<string, Readiness> = {};
    for (const def of defs) result[def.id] = getReadiness(def, recovery, now);
    return result;
  }, [recoveryOn, defs, recovery, now]);
  const summary = readiness ? summarizeReadiness(defs, recovery, now) : undefined;
  const summaryText = summary && summary.tracked > 0 ? describeSummary(summary, now) : undefined;

  const stats: MeasurementStat[] = [
    { label: 'Weekly avg', value: average != null ? formatMeasurement(average, 'kg', units) : '–' },
    {
      label: 'Per week',
      value: rate != null ? formatChange(rate, 'kg', units, 2) : '–',
      good: rate != null && isTowardGoal(rate, WEIGHT_DEF, direction) === true,
    },
    {
      label: 'To goal',
      value:
        goalKg != null && (average ?? latest?.value) != null
          ? formatMeasurement(Math.abs(goalKg - (average ?? latest?.value ?? 0)), 'kg', units)
          : 'No goal',
    },
  ];

  const openEntry = (entryId: string) => {
    const entry = entries.find(item => item.id === entryId);
    if (entry) setEditing(entry);
  };

  const goalText =
    goalKg != null
      ? ` · Goal ${formatMeasurement(goalKg, 'kg', units)} (${direction})`
      : direction !== 'keep'
        ? ` · Goal: ${direction}`
        : '';

  return (
    <ScreenFrame
      onClose={() => navigation.goBack()}
      headerContent={
        <>
          <ScreenTitleIcon id="body" />
          <Text
            style={styles.title}
            numberOfLines={1}
          >
            Body
            {latest && (
              <Text style={{ color: WEIGHT_COLOR }}>{` · ${formatMeasurement(latest.value, 'kg', units)}`}</Text>
            )}
          </Text>
        </>
      }
      rightContent={
        <Button
          variant="icon"
          onPress={() => setSettingsOpen(true)}
          accessibilityLabel="Body settings"
        >
          <Ionicons
            name="settings-outline"
            size={20}
            color={Colors.text.light}
          />
        </Button>
      }
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          wideContentStyle(wide, undefined, landscape),
          { paddingBottom: 96 + insets.bottom },
        ]}
      >
        <Text style={styles.subtitle}>
          {latest ? `Weighed ${weighedWhen(latest.ts, now)}${goalText}` : `No weigh-ins yet${goalText}`}
        </Text>

        <ColumnFlow gap={8}>
          <View style={styles.section}>
            <View style={styles.sectionRow}>
              <CueSectionLabel>Weight</CueSectionLabel>
              <RangeChips
                value={range}
                onChange={setRange}
              />
            </View>
            <MeasurementChart
              series={weights}
              from={from}
              now={now}
              height={150}
              color={WEIGHT_COLOR}
              trend
              goal={goalKg}
              toShown={value => toDisplay(value, 'kg', units)}
              onDotPress={openEntry}
            />
            <MeasurementStats stats={stats} />
            {weights.length > 0 && (
              <Text style={styles.hint}>Dots are weigh-ins, the line is the 7-day average. Tap a dot to edit it.</Text>
            )}
          </View>
          <View style={styles.section}>
            {summaryText && summary && (
              <>
                <CueSectionLabel>Ready to measure</CueSectionLabel>
                <ReadyBanner
                  ready={summary.readyNow >= summary.tracked}
                  title={summaryText.title}
                  sub={summaryText.sub}
                />
              </>
            )}

            <View style={styles.sectionRow}>
              <CueSectionLabel>Measurements</CueSectionLabel>
              <Pressable
                onPress={() => setSettingsOpen(true)}
                hitSlop={8}
                accessibilityRole="button"
              >
                <Text style={styles.action}>Edit list ›</Text>
              </Pressable>
            </View>
            {defs.length > 0 ? (
              <MeasurementList
                defs={defs}
                entries={entries}
                from={from}
                rangeLabel={RANGE_LABELS[range]}
                now={now}
                units={units}
                direction={direction}
                readiness={readiness}
                onOpen={id => navigation.navigate('Measurement', { measurementId: id })}
              />
            ) : (
              <Text style={styles.hint}>No tape measurements on. Tap Edit list to pick some.</Text>
            )}
          </View>
        </ColumnFlow>
      </ScrollView>
      {/* Wide windows: a compact centred button instead of one across the whole page. */}
      <View style={[styles.footer, wide && styles.footerWide, { paddingBottom: 12 + insets.bottom }]}>
        <Button
          variant="primary"
          size="md"
          onPress={() => setLogging(true)}
          style={[styles.logButton, wide && styles.logButtonWide]}
        >
          + Log weigh-in
        </Button>
      </View>
      {logging && <BodyLogSheet onClose={() => setLogging(false)} />}
      {editing && (
        <BodyLogSheet
          entry={editing}
          onClose={() => setEditing(null)}
        />
      )}
      {settingsOpen && <BodySettingsDialog onClose={() => setSettingsOpen(false)} />}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  content: { gap: 8, paddingHorizontal: 16 },
  section: { gap: 8 },
  title: { flex: 1, color: Colors.text.primary, fontSize: 17, fontWeight: '700' },
  subtitle: { color: Colors.text.muted, fontSize: 12, lineHeight: 16 },
  sectionRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  action: { color: Colors.text.light, fontSize: 12, fontWeight: '700', paddingHorizontal: 4 },
  hint: { color: Colors.text.faint, fontSize: 12, lineHeight: 17, paddingHorizontal: 4 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 8 },
  footerWide: { alignItems: 'center' },
  logButton: { borderRadius: 24 },
  logButtonWide: { minWidth: 240, paddingHorizontal: 32 },
});
