import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { NeedLineChart } from '../../../components/needs/charts/need-line-chart';
import { Text } from '../../../components/text';
import { useAdenosineStore } from '../../../store/adenosine-store';
import { useHealthStore } from '../../../store/health-store';
import {
  ADENOSINE_CLEAR_CHOICES,
  ADENOSINE_LOOKBACK_CHOICES,
  ADENOSINE_MAX_HOURS_CHOICES,
  formatAdenosineHours,
  getCurveCeiling,
  getResearchBuildup,
  getRestedHours,
  NAP_MAX_HOURS,
} from '../../../utils/adenosine-utils';
import { Colors } from '../../../utils/colors';
import { importOlderHealthSleeps } from '../../../utils/google-health-sync';

const RESEARCH_COLOR = '#a78bfa';
const RULE_COLOR = Colors.type.neutral;
const CHART_HOURS = 40;

/** The counting rule, its settings, and the rule drawn next to the sleep-science curve. */
interface AdenosineHowItWorksProps {
  /** What the look-back window read, shown under its choices. */
  dataNote: string;
}

export function AdenosineHowItWorks({ dataNote }: AdenosineHowItWorksProps) {
  const settings = useAdenosineStore();
  const { model, maxHours, clearPerHour, lookbackDays, countNaps, useAsleepTime, enabled, update } = settings;
  const curve = model === 'curve';
  const canImport = useHealthStore(state => state.tokens != null && state.sleepBehaviorId != null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<string>();
  const lookbackLabel =
    ADENOSINE_LOOKBACK_CHOICES.find(choice => choice.days === lookbackDays)?.label ?? `${lookbackDays}d`;
  const importOlder = async () => {
    setImporting(true);
    setImportResult(undefined);
    const result = await importOlderHealthSleeps(lookbackDays);
    setImporting(false);
    setImportResult(
      'error' in result
        ? result.error
        : result.added > 0
          ? `Added ${result.added} sleep${result.added === 1 ? '' : 's'} from Fitbit.`
          : 'Fitbit had no older sleeps to add.',
    );
  };
  const series = useMemo(() => {
    const hours = Array.from({ length: CHART_HOURS + 1 }, (_, h) => h);
    return [
      {
        key: 'research',
        color: RESEARCH_COLOR,
        points: hours.map(h => ({ x: h, y: getResearchBuildup(h, maxHours) })),
      },
      {
        key: 'rule',
        color: RULE_COLOR,
        points: [
          { x: 0, y: 0 },
          { x: CHART_HOURS, y: CHART_HOURS },
        ],
      },
    ];
  }, [maxHours]);
  const clearsFull = formatAdenosineHours(maxHours / clearPerHour);
  const max = formatAdenosineHours(maxHours);
  const rested = formatAdenosineHours(getRestedHours(settings));

  const curveRules = [
    {
      badge: '↗',
      bg: '#3a2f0a',
      fg: Colors.type.neutral,
      text: `builds while awake, slower the longer you're up (levels off near ${formatAdenosineHours(getCurveCeiling(maxHours))})`,
    },
    {
      badge: '↘',
      bg: Colors.typeBtn.desirable,
      fg: Colors.typeText.desirable,
      text: `sleep clears it fast at first, then slower: ${clearsFull} takes ${max} down to ${rested} (rested)`,
    },
    {
      badge: rested,
      bg: Colors.status.info,
      fg: Colors.text.primary,
      text: "below this you're rested; more sleep barely lowers it, so wake up",
    },
    {
      badge: max,
      bg: Colors.typeBtn.undesirable,
      fg: Colors.typeText.undesirable,
      text: 'bar is full and red',
    },
  ];
  const lineRules = [
    { badge: '+1h', bg: '#3a2f0a', fg: Colors.type.neutral, text: "for every hour you're awake" },
    {
      badge: `−${formatAdenosineHours(clearPerHour)}`,
      bg: Colors.typeBtn.desirable,
      fg: Colors.typeText.desirable,
      text: `for every hour asleep (${clearsFull} clears ${formatAdenosineHours(maxHours)})`,
    },
    {
      badge: formatAdenosineHours(maxHours),
      bg: Colors.typeBtn.undesirable,
      fg: Colors.typeText.undesirable,
      text: 'bar is full and red; keeps counting past it',
    },
  ];
  const rules = curve ? curveRules : lineRules;

  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        {rules.map(rule => (
          <View
            key={rule.text}
            style={styles.rule}
          >
            <View style={[styles.badge, { backgroundColor: rule.bg }]}>
              <Text
                style={[styles.badgeText, { color: rule.fg }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {rule.badge}
              </Text>
            </View>
            <Text style={styles.ruleText}>{rule.text}</Text>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.settingLabel}>Buildup follows</Text>
        <View style={styles.choices}>
          <Choice
            label="Research curve"
            active={curve}
            onPress={() => update({ model: 'curve' })}
          />
          <Choice
            label="Straight line"
            active={!curve}
            onPress={() => update({ model: 'linear' })}
          />
        </View>
        <Text style={styles.settingLabel}>Red (max) at</Text>
        <View style={styles.choices}>
          {ADENOSINE_MAX_HOURS_CHOICES.map(value => (
            <Choice
              key={value}
              label={formatAdenosineHours(value)}
              active={value === maxHours}
              onPress={() => update({ maxHours: value })}
            />
          ))}
        </View>
        <Text style={styles.settingLabel}>{curve ? 'Full night (clears the max)' : 'Cleared per hour of sleep'}</Text>
        <View style={styles.choices}>
          {ADENOSINE_CLEAR_CHOICES.map(value => (
            <Choice
              key={value}
              label={formatAdenosineHours(curve ? maxHours / value : value)}
              active={value === clearPerHour}
              onPress={() => update({ clearPerHour: value })}
            />
          ))}
        </View>
        <Text style={styles.settingLabel}>Look back for sleeps</Text>
        <View style={styles.choices}>
          {ADENOSINE_LOOKBACK_CHOICES.map(choice => (
            <Choice
              key={choice.days}
              label={choice.label}
              active={choice.days === lookbackDays}
              onPress={() => update({ lookbackDays: choice.days })}
            />
          ))}
        </View>
        <Text style={styles.note}>{dataNote}</Text>
        {canImport && (
          <Pressable
            style={({ pressed }) => [styles.importButton, (pressed || importing) && styles.pressed]}
            onPress={importOlder}
            disabled={importing}
            accessibilityRole="button"
          >
            <Text
              style={styles.importText}
              numberOfLines={1}
            >
              {importing ? 'Importing from Fitbit…' : `Import Fitbit sleep from the last ${lookbackLabel}`}
            </Text>
          </Pressable>
        )}
        {importResult != null && <Text style={styles.note}>{importResult}</Text>}
        <ToggleRow
          label={`Naps clear it too (sleeps under ${NAP_MAX_HOURS}h)`}
          value={countNaps}
          onChange={value => update({ countNaps: value })}
        />
        <ToggleRow
          label="Use Fitbit time asleep, not time in bed"
          value={useAsleepTime}
          onChange={value => update({ useAsleepTime: value })}
        />
        <ToggleRow
          label="Show the bar in Needs"
          value={enabled}
          onChange={value => update({ enabled: value })}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>STRAIGHT LINE VS RESEARCH CURVE</Text>
        <NeedLineChart
          xMin={0}
          xMax={CHART_HOURS}
          yMin={0}
          yMax={CHART_HOURS}
          height={120}
          series={series}
          guideY={maxHours}
          guideColor={Colors.type.undesirable}
          xLabels={[0, maxHours, 24, CHART_HOURS].map(x => ({ x, label: `${x}h` }))}
        />
        <View style={styles.legend}>
          <LegendItem
            color={RULE_COLOR}
            label="Straight line"
          />
          <LegendItem
            color={RESEARCH_COLOR}
            label="Sleep-science curve"
          />
        </View>
        <Text style={styles.note}>
          {`Hours awake along the bottom. Real adenosine is a concentration (nM) that can't be measured at home, so this counts hours. In studies it builds up more slowly the longer you're awake: ${CHART_HOURS}h awake is about ${formatAdenosineHours(getResearchBuildup(CHART_HOURS, maxHours))} on the curve. Both agree at ${formatAdenosineHours(maxHours)}.`}
        </Text>
      </View>
    </View>
  );
}

function Choice({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.choice, active && styles.choiceActive, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}
    >
      <Text
        style={[styles.choiceText, active && styles.choiceTextActive]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <View style={styles.toggleRow}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: Colors.status.success }}
        thumbColor={Colors.text.primary}
      />
    </View>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendLine, { backgroundColor: color }]} />
      <Text
        style={styles.legendText}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  card: {
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    padding: 12,
    gap: 6,
  },
  cardTitle: { color: Colors.text.faint, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  rule: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 2 },
  badge: {
    width: 40,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: { fontSize: 12, fontWeight: '800' },
  ruleText: { color: Colors.text.secondary, fontSize: 14, flex: 1 },
  settingLabel: { color: Colors.text.secondary, fontSize: 14, marginTop: 4 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  choice: {
    minWidth: 52,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 17,
    backgroundColor: Colors.bg.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceActive: { backgroundColor: Colors.status.info },
  choiceText: { color: Colors.text.light, fontSize: 13, fontWeight: '700' },
  choiceTextActive: { color: Colors.text.primary },
  pressed: { opacity: 0.7 },
  importButton: {
    alignSelf: 'flex-start',
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    backgroundColor: Colors.bg.input,
    justifyContent: 'center',
  },
  importText: { color: '#93c5fd', fontSize: 13, fontWeight: '700' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 2 },
  toggleLabel: { color: Colors.text.secondary, fontSize: 14, flex: 1 },
  legend: { flexDirection: 'row', gap: 14, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendLine: { width: 16, height: 3, borderRadius: 2 },
  legendText: { color: Colors.text.light, fontSize: 12 },
  note: { color: Colors.text.muted, fontSize: 12, lineHeight: 17 },
});
