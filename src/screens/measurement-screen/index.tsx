import { Ionicons } from '@expo/vector-icons';
import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/button';
import { ColumnFlow } from '../../components/column-flow';
import { CueSectionLabel } from '../../components/cues/cue-section-label';
import { BodyLogSheet } from '../../components/measurements/body-log-sheet';
import { MeasurementChart, WEIGHT_COLOR } from '../../components/measurements/measurement-chart';
import { type MeasurementStat, MeasurementStats } from '../../components/measurements/measurement-stats';
import { ReadyBanner } from '../../components/measurements/ready-banner';
import { ScreenFrame } from '../../components/screen-frame';
import { Text } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { useMinuteTick } from '../../hooks/use-minute-tick';
import { useRecoveryContext } from '../../hooks/use-recovery-context';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { useMeasurementsStore } from '../../store/measurements-store';
import type { MeasurementEntry } from '../../types/measurement';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import {
  changeSince,
  formatChange,
  formatMeasuredAgo,
  formatMeasurement,
  getBothSidesDefs,
  getLatest,
  getMeasurementDefs,
  getSeries,
  isTowardGoal,
  toDisplay,
  WEIGHT_ID,
  withoutEarly,
} from '../../utils/measurement-utils';
import {
  formatMuscles,
  formatReadyAt,
  getMeasurementMuscles,
  getReadiness,
  getWaitHours,
  muscleLabel,
} from '../../utils/muscle-utils';
import { formatTime } from '../../utils/time-utils';

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_ROWS = 60;

/** One measurement: its chart since the first entry, changes, and every entry (tap one to edit it). */
export function MeasurementScreen() {
  const navigation = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'Measurement'>>();
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const entries = useMeasurementsStore(state => state.entries);
  const customDefs = useMeasurementsStore(state => state.customDefs);
  const units = useMeasurementsStore(state => state.units);
  const direction = useMeasurementsStore(state => state.goalDirection);
  const goalKg = useMeasurementsStore(state => state.goalKg);
  const [logging, setLogging] = useState(false);
  const [editing, setEditing] = useState<MeasurementEntry | null>(null);
  const [showHint, setShowHint] = useState(false);
  const { ctx: recovery, active: recoveryOn } = useRecoveryContext();

  const def = [...getMeasurementDefs(customDefs), ...getBothSidesDefs([params.measurementId], customDefs)].find(
    item => item.id === params.measurementId,
  );
  const now = useMinuteTick();
  const series = useMemo(() => getSeries(entries, params.measurementId), [entries, params.measurementId]);
  if (!def) {
    return (
      <ScreenFrame onClose={() => navigation.goBack()}>
        <Text style={styles.hint}>This measurement was removed.</Text>
      </ScreenFrame>
    );
  }

  const isWeight = def.id === WEIGHT_ID;
  const color = isWeight ? WEIGHT_COLOR : Colors.type.desirable;
  const latest = getLatest(series);
  const from = series[0]?.ts ?? now - 30 * DAY_MS;
  const fair = withoutEarly(series);
  const earlyCount = series.length - fair.length;
  const sinceStart = changeSince(fair, from);
  const lastMonth = changeSince(fair, now - 30 * DAY_MS);
  const muscles = getMeasurementMuscles(def, recovery.muscleOverrides);
  const readiness = recoveryOn ? getReadiness(def, recovery, now) : undefined;
  const waitId = def.baseId ?? def.id;
  const setWhen = (ts: number) => {
    const ago = formatMeasuredAgo(ts, now);
    return `${ago === 'today' || ago === 'yesterday' ? ago : new Date(ts).toLocaleDateString('en-US', { weekday: 'short' })} ${formatTime(ts)}`;
  };
  const banner = readiness?.tracked
    ? readiness.ready
      ? {
          title: 'Ready to measure',
          sub: readiness.lastSet
            ? `Last trained ${setWhen(readiness.lastSet.ts)} (${readiness.lastSet.behaviorName}) · waits ${getWaitHours(waitId, recovery)} h`
            : `Waits ${getWaitHours(waitId, recovery)} h after a set for ${formatMuscles(muscles)}`,
        }
      : {
          title: readiness.readyAt != null ? `Ready ${formatReadyAt(readiness.readyAt, now)}` : 'Not ready yet',
          sub: readiness.lastSet
            ? `${muscleLabel(readiness.lastSet.muscle)}: ${readiness.lastSet.behaviorName}, ${setWhen(readiness.lastSet.ts)}`
            : undefined,
        }
    : undefined;
  const statOf = (label: string, change: number | undefined): MeasurementStat => ({
    label,
    value: change != null ? formatChange(change, def.unit, units) : '–',
    good: change != null && isTowardGoal(change, def, direction) === true,
  });
  const stats: MeasurementStat[] = [
    statOf('Since start', sinceStart),
    statOf('Last 30 days', lastMonth),
    earlyCount > 0
      ? { label: 'Early readings', value: String(earlyCount) }
      : { label: 'Measured', value: latest ? formatMeasuredAgo(latest.ts, now) : '–' },
  ];
  const rows = [...series].reverse().slice(0, MAX_ROWS);
  const openEntry = (entryId: string) => {
    const entry = entries.find(item => item.id === entryId);
    if (entry) setEditing(entry);
  };

  return (
    <ScreenFrame
      onClose={() => navigation.goBack()}
      headerContent={
        <>
          <Text style={styles.headerEmoji}>{def.emoji}</Text>
          <Text
            style={styles.title}
            numberOfLines={1}
          >
            {def.name}
            {latest && <Text style={{ color }}>{` · ${formatMeasurement(latest.value, def.unit, units)}`}</Text>}
          </Text>
        </>
      }
      rightContent={
        def.hint ? (
          <Button
            variant="icon"
            onPress={() => setShowHint(shown => !shown)}
            accessibilityLabel="How to measure"
          >
            <Ionicons
              name="information-circle-outline"
              size={22}
              color={Colors.text.light}
            />
          </Button>
        ) : undefined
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
          {muscles.length > 0 ? `${formatMuscles(muscles)} · ` : ''}
          {series.length > 0
            ? `${series.length} ${series.length === 1 ? 'entry' : 'entries'} since ${new Date(series[0].ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
            : 'Nothing logged yet'}
        </Text>
        {showHint && def.hint && <Text style={styles.howTo}>{def.hint}</Text>}
        <ColumnFlow gap={8}>
          <View style={styles.section}>
            {banner && (
              <ReadyBanner
                ready={readiness?.ready === true}
                title={banner.title}
                sub={banner.sub}
              />
            )}
            <MeasurementChart
              series={series}
              from={from}
              now={now}
              height={130}
              color={color}
              trend={isWeight}
              goal={isWeight ? goalKg : undefined}
              toShown={value => toDisplay(value, def.unit, units)}
              onDotPress={openEntry}
            />
            <MeasurementStats stats={stats} />
          </View>
          {rows.length > 0 && (
            <View style={styles.section}>
              <CueSectionLabel>Entries</CueSectionLabel>
              <View style={styles.list}>
                {rows.map((point, index) => {
                  // Change from the previous fair reading; an early one shows "Early" instead.
                  const previous = rows.slice(index + 1).find(row => !row.early);
                  const change = previous && !point.early ? point.value - previous.value : undefined;
                  const good = change != null && isTowardGoal(change, def, direction) === true;
                  return (
                    <Pressable
                      key={point.entryId}
                      style={[styles.row, index > 0 && styles.divider]}
                      onPress={() => openEntry(point.entryId)}
                      accessibilityRole="button"
                    >
                      <Text
                        style={styles.date}
                        numberOfLines={1}
                      >
                        {new Date(point.ts).toLocaleDateString('en-US', {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </Text>
                      {point.early && (
                        <Text
                          style={[styles.change, styles.early]}
                          numberOfLines={1}
                        >
                          Early
                        </Text>
                      )}
                      {change != null && (
                        <Text
                          style={[styles.change, good && styles.good]}
                          numberOfLines={1}
                        >
                          {formatChange(change, def.unit, units)}
                        </Text>
                      )}
                      <Text
                        style={styles.value}
                        numberOfLines={1}
                      >
                        {formatMeasurement(point.value, def.unit, units)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={styles.hint}>Tap an entry to change or delete it.</Text>
            </View>
          )}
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
          {`+ Log ${def.name.toLowerCase()}`}
        </Button>
      </View>
      {logging && (
        <BodyLogSheet
          focusId={def.id}
          onClose={() => setLogging(false)}
        />
      )}
      {editing && (
        <BodyLogSheet
          entry={editing}
          onClose={() => setEditing(null)}
        />
      )}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  content: { gap: 8, paddingHorizontal: 16 },
  section: { gap: 8 },
  headerEmoji: { fontSize: 22 },
  title: { flex: 1, color: Colors.text.primary, fontSize: 17, fontWeight: '700' },
  subtitle: { color: Colors.text.muted, fontSize: 12, lineHeight: 16 },
  howTo: {
    color: Colors.text.secondary,
    fontSize: 13,
    lineHeight: 18,
    backgroundColor: Colors.bg.input,
    borderRadius: 10,
    padding: 10,
  },
  list: { backgroundColor: Colors.bg.primary, borderRadius: 12, paddingHorizontal: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border.default },
  date: { flex: 1, minWidth: 0, color: Colors.text.primary, fontSize: 14 },
  change: { color: Colors.text.muted, fontSize: 12, fontWeight: '700', flexShrink: 0 },
  good: { color: Colors.type.desirable },
  early: { color: Colors.type.neutral },
  value: {
    color: Colors.text.primary,
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 0,
    minWidth: 64,
    textAlign: 'right',
  },
  hint: { color: Colors.text.faint, fontSize: 12, lineHeight: 17, paddingHorizontal: 4 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 8 },
  footerWide: { alignItems: 'center' },
  logButton: { borderRadius: 24 },
  logButtonWide: { minWidth: 240, paddingHorizontal: 32 },
});
