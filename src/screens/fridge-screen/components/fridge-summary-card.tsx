import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SegmentedControl } from '../../../components/segmented-control';
import { Text } from '../../../components/text';
import { type FridgeRange, useFridgeUiStore } from '../../../store/fridge-ui-store';
import { Colors } from '../../../utils/colors';
import { type FoodCoverage, formatShortage, getFoodDays, isCalorieField } from '../../../utils/fridge-utils';

const RANGES: { id: FridgeRange; label: string; span: string }[] = [
  { id: 1, label: 'Tomorrow', span: 'tomorrow' },
  { id: 3, label: '3 days', span: '3 days' },
  { id: 7, label: 'Week', span: 'a week' },
];

const number = (value: number) => Math.round(value).toLocaleString('en-US');

interface FridgeSummaryCardProps {
  coverage: FoodCoverage[];
  /** Cooked portions that can be eaten right away. */
  portions: number;
  /** Opens where daily goals are set. Undefined hides the link. */
  onSetGoals?: () => void;
}

/** How long the food at home lasts, and each macro against its goal for tomorrow, 3 days or a week. */
export function FridgeSummaryCard({ coverage, portions, onSetGoals }: FridgeSummaryCardProps) {
  const range = useFridgeUiStore(state => state.range);
  const setRange = useFridgeUiStore(state => state.setRange);
  const days = getFoodDays(coverage);
  const withGoal = coverage.filter(entry => entry.days != null);
  const first = [...withGoal].sort((a, b) => (a.days ?? 0) - (b.days ?? 0))[0];
  const shortage = formatShortage(coverage, range);
  const span = RANGES.find(item => item.id === range)?.span ?? '';
  const calories = coverage.find(entry => isCalorieField(entry.field)) ?? coverage[0];
  const notes = [
    portions > 0 ? `${portions} cooked ${portions === 1 ? 'portion' : 'portions'} ready to eat.` : '',
    withGoal.length > 1 && first?.days != null
      ? `First to run out: ${first.field.label.toLowerCase()}, after ${first.days.toFixed(1)} days.`
      : '',
  ].filter(Boolean);
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <Text style={styles.big}>{days != null ? days.toFixed(1) : number(calories?.stored ?? 0)}</Text>
        <Text
          style={styles.topLabel}
          numberOfLines={1}
        >
          {days != null ? 'days of food at home' : `${calories?.field.unit || calories?.field.label || ''} at home`}
        </Text>
      </View>
      {notes.length > 0 && <Text style={styles.notes}>{notes.join(' ')}</Text>}
      {withGoal.length > 0 && (
        <View style={styles.ranges}>
          <SegmentedControl
            options={RANGES}
            value={range}
            onChange={setRange}
            small
            fit
          />
        </View>
      )}
      {coverage.map(({ field, stored, goal }, index) => {
        const need = goal != null ? goal * range : undefined;
        const short = need != null && Math.round(need - stored) >= 1;
        return (
          <View
            key={field.key}
            style={styles.macro}
          >
            <Text
              style={styles.name}
              numberOfLines={1}
            >
              {field.label}
            </Text>
            <View style={styles.track}>
              {need != null && (
                <View
                  style={[
                    styles.fill,
                    {
                      width: `${Math.min(100, (stored / need) * 100)}%`,
                      backgroundColor: Colors.metadataBar[index % Colors.metadataBar.length],
                    },
                  ]}
                />
              )}
            </View>
            <Text
              style={styles.value}
              numberOfLines={1}
            >
              <Text style={[styles.stored, short && styles.short]}>{number(stored)}</Text>
              {need != null ? ` / ${number(need)}` : ''}
              {field.unit ? ` ${field.unit}` : ''}
            </Text>
          </View>
        );
      })}
      {withGoal.length > 0 ? (
        <View style={styles.verdict}>
          <Ionicons
            name={shortage ? 'cart-outline' : 'checkmark-circle'}
            size={17}
            color={shortage ? Colors.type.neutral : Colors.type.desirable}
          />
          <Text style={[styles.verdictText, shortage ? styles.short : styles.enough]}>
            {shortage ? `For ${span}, buy about ${shortage} more.` : `Enough for ${span}.`}
          </Text>
        </View>
      ) : onSetGoals ? (
        <Pressable
          onPress={onSetGoals}
          hitSlop={8}
          accessibilityRole="button"
        >
          <Text style={styles.link}>Set daily goals to see how many days this lasts</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.bg.card,
    borderWidth: 1,
    borderColor: Colors.border.default,
    borderRadius: 16,
    padding: 14,
  },
  top: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  big: { color: Colors.text.primary, fontSize: 34, fontWeight: '700', letterSpacing: -1 },
  topLabel: { flex: 1, minWidth: 0, color: Colors.text.secondary, fontSize: 16 },
  notes: { color: Colors.text.light, fontSize: 13, lineHeight: 18, marginTop: 2 },
  ranges: { marginTop: 12, marginBottom: 8 },
  macro: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 26 },
  name: { width: 62, color: Colors.text.secondary, fontSize: 13 },
  track: {
    flex: 1,
    minWidth: 0,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.bg.elevated,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: 4 },
  value: { flexShrink: 0, minWidth: 118, textAlign: 'right', color: Colors.text.muted, fontSize: 13 },
  stored: { color: Colors.text.primary, fontSize: 13, fontWeight: '600' },
  short: { color: Colors.type.neutral },
  enough: { color: Colors.type.desirable },
  verdict: { flexDirection: 'row', alignItems: 'flex-start', gap: 7, marginTop: 8 },
  verdictText: { flex: 1, minWidth: 0, fontSize: 13, lineHeight: 18 },
  link: { color: Colors.type.desirable, fontSize: 13, fontWeight: '600', marginTop: 10 },
});
