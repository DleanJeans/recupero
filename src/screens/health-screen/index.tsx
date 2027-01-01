import { Ionicons } from '@expo/vector-icons';
import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/button';
import { ColumnFlow } from '../../components/column-flow';
import { CueSectionLabel } from '../../components/cues/cue-section-label';
import { CueSegmentedControl } from '../../components/cues/cue-segmented-control';
import { HealthChart } from '../../components/health/health-chart';
import { HEALTH_TONE_COLORS } from '../../components/health/health-colors';
import { ScreenFrame } from '../../components/screen-frame';
import { Text } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { useHealthBars } from '../../hooks/use-health-bars';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { useHealthBarsStore } from '../../store/health-bars-store';
import { useWakeBonusStore } from '../../store/wake-bonus-store';
import type { HealthBarId } from '../../types/health-bar';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { getHealthTone, HEALTH_BAR_IDS, HEALTH_BAR_INFO, MAX_HEALTH } from '../../utils/health-bar-utils';
import type { HealthChartRange } from '../../utils/health-chart-utils';
import { formatHp, getHealthLine, getHealthToneLabel } from '../../utils/health-text-utils';
import { formatCompactDate, formatTime } from '../../utils/time-utils';
import { HealthCauses } from './components/health-causes';
import { HealthLog } from './components/health-log';
import { HealthPayback } from './components/health-payback';

const BARS = HEALTH_BAR_IDS.map(bar => ({
  value: bar,
  label: `${HEALTH_BAR_INFO[bar].emoji} ${HEALTH_BAR_INFO[bar].label}`,
}));
const RANGES: ReadonlyArray<{ value: HealthChartRange; label: string }> = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
];

/** Mind and Body health: the number now and why, a week or month of both, and what moved it today. */
export function HealthScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const params = useRoute<RouteProp<RootStackParamList, 'Health'>>().params;
  const [bar, setBar] = useState<HealthBarId>(params?.bar === 'body' ? 'body' : 'mind');
  const [range, setRange] = useState<HealthChartRange>('week');
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const snapshot = useHealthBars();
  const enabled = useHealthBarsStore(state => state.enabled);
  const rates = useHealthBarsStore(state => state.rates);
  const targetSleepHours = useWakeBonusStore(state => state.targetSleepHours);

  const renderContent = () => {
    if (!enabled) return <Text style={styles.empty}>Health bars are off. Turn them on in settings (top right).</Text>;
    if (!snapshot) return <Text style={styles.empty}>Going through your history…</Text>;
    const { health, now } = snapshot;
    if (health.startedAt == null) {
      return <Text style={styles.empty}>Log a sleep or check in on a need to start your health bars.</Text>;
    }
    const state = health[bar];
    const color = HEALTH_TONE_COLORS[getHealthTone(state.hp)];
    const line = getHealthLine(bar, health, now, ts => formatTime(ts), rates.paybackFullPct);
    return (
      <ColumnFlow gap={10}>
        <View style={styles.section}>
          <View style={styles.hero}>
            <View style={styles.bigRow}>
              <Text
                style={[styles.big, { color }]}
                numberOfLines={1}
              >
                {Math.round(state.hp)}
                <Text style={styles.max}>{` / ${MAX_HEALTH}`}</Text>
              </Text>
              <Text
                style={[styles.tone, { color }]}
                numberOfLines={1}
              >
                {getHealthToneLabel(state.hp)}
              </Text>
              <Text
                style={[
                  styles.change,
                  Math.round(state.todayChange) === 0 && styles.same,
                  Math.round(state.todayChange) < 0 && styles.down,
                ]}
                numberOfLines={1}
              >
                {formatHp(state.todayChange)} today
              </Text>
            </View>
            <Text style={[styles.line, line.hurting && styles.down]}>{line.text}</Text>
          </View>

          {bar === 'body' && health.pending ? (
            <HealthPayback
              pending={health.pending}
              targetSleepHours={targetSleepHours}
              rates={rates}
            />
          ) : null}
        </View>
        <View style={styles.section}>
          <CueSectionLabel>{range === 'week' ? 'Last 7 days' : 'Last 30 days'}</CueSectionLabel>
          <View style={styles.card}>
            <CueSegmentedControl
              value={range}
              options={RANGES}
              onChange={setRange}
              fit
            />
            <HealthChart
              health={health}
              range={range}
              now={now}
            />
          </View>
        </View>
        <View style={styles.section}>
          <CueSectionLabel>What moved it today</CueSectionLabel>
          <HealthCauses causes={state.causes} />
        </View>
        <View style={styles.section}>
          <CueSectionLabel>Today</CueSectionLabel>
          <HealthLog
            entries={health.log.filter(entry => entry.bars.includes(bar))}
            targetSleepHours={targetSleepHours}
          />
          <Text style={styles.hint}>
            Worked out from everything you logged since {formatCompactDate(health.startedAt)}. Change an old log and
            your health follows.
          </Text>
        </View>
      </ColumnFlow>
    );
  };

  return (
    <ScreenFrame
      onClose={() => navigation.goBack()}
      headerContent={
        <>
          <Text
            style={styles.title}
            numberOfLines={1}
          >
            Health
          </Text>
          <Text
            style={styles.badge}
            numberOfLines={1}
          >
            EXPERIMENTAL
          </Text>
        </>
      }
      rightContent={
        <Button
          variant="icon"
          onPress={() => navigation.navigate('HealthBarsSettings')}
          accessibilityLabel="Health bars settings"
        >
          <Ionicons
            name="settings-outline"
            size={22}
            color={Colors.text.secondary}
          />
        </Button>
      }
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          wideContentStyle(wide, undefined, landscape),
          { paddingBottom: styles.content.paddingBottom + insets.bottom },
        ]}
      >
        <CueSegmentedControl
          value={bar}
          options={BARS}
          onChange={next => {
            setBar(next);
            // Kept in the screen's params, so a reload comes back to this bar
            navigation.setParams({ bar: next });
          }}
          fit
        />
        {renderContent()}
      </ScrollView>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  title: { flexShrink: 1, color: Colors.text.primary, fontSize: 17, fontWeight: '700' },
  badge: {
    color: Colors.type.neutral,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
    borderWidth: 1,
    borderColor: '#5b4a1a',
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  content: { padding: 16, paddingBottom: 32, gap: 10 },
  empty: { color: Colors.text.muted, fontSize: 14, lineHeight: 20, paddingVertical: 12 },
  section: { gap: 10 },
  hero: { gap: 4 },
  bigRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  big: { flexShrink: 0, fontSize: 40, fontWeight: '700' },
  max: { color: Colors.text.faint, fontSize: 16, fontWeight: '400' },
  tone: { flex: 1, fontSize: 14, fontWeight: '600' },
  change: { flexShrink: 0, color: Colors.type.desirable, fontSize: 14, fontWeight: '700' },
  same: { color: Colors.text.muted },
  line: { color: Colors.text.muted, fontSize: 13, lineHeight: 18 },
  down: { color: Colors.type.undesirable },
  card: {
    backgroundColor: Colors.bg.input,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    padding: 10,
    gap: 10,
  },
  hint: { color: Colors.text.faint, fontSize: 12, lineHeight: 17 },
});
