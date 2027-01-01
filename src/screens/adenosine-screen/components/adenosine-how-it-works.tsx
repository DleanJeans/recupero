import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { NeedLineChart } from '../../../components/needs/charts/need-line-chart';
import { Text } from '../../../components/text';
import { useAdenosineStore } from '../../../store/adenosine-store';
import {
  formatAdenosineHours,
  getCurveCeiling,
  getResearchBuildup,
  getRestedHours,
} from '../../../utils/adenosine-utils';
import { Colors } from '../../../utils/colors';

const RESEARCH_COLOR = '#a78bfa';
const RULE_COLOR = Colors.type.neutral;
const CHART_HOURS = 40;

/** The counting rule, and the rule drawn next to the sleep-science curve. */
export function AdenosineHowItWorks() {
  const settings = useAdenosineStore();
  const { model, maxHours, clearPerHour } = settings;
  const curve = model === 'curve';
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
      text: 'red from here, and the bar in Needs is full',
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
      text: 'red from here, and the bar in Needs is full; keeps counting past it',
    },
  ];
  const rules = [
    ...(curve ? curveRules : lineRules),
    {
      badge: '0h',
      bg: Colors.bg.input,
      fg: Colors.text.primary,
      text: "today's bar starts here when you first wake up; a nap lowers it without restarting it",
    },
  ];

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
  legend: { flexDirection: 'row', gap: 14, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendLine: { width: 16, height: 3, borderRadius: 2 },
  legendText: { color: Colors.text.light, fontSize: 12 },
  note: { color: Colors.text.muted, fontSize: 12, lineHeight: 17 },
});
