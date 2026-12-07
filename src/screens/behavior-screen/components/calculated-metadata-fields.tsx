import React from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { DailyGoalProgressBar } from '../../../components/daily-goal-progress-bar';
import { Text } from '../../../components/text';
import type { MetadataField } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import {
  type DailyGoalProgress,
  formatMetadataAmountBasis,
  getMetadataFieldUnit,
} from '../../../utils/metadata-calculation-utils';
import { formatCompactNumber } from '../../../utils/number-utils';

interface CalculatedMetadataFieldsProps {
  amountField?: MetadataField;
  defaultMetadata?: Record<string, number>;
  /** Amount the rates are given for; undefined = 100. */
  rateBasis?: number;
  fields: MetadataField[];
  metadataValues: Record<string, string>;
  calculatedMetadataValues: Record<string, number>;
  style?: StyleProp<ViewStyle>;
  /** Per-field progress for fields that have a `dailyGoal`. Rows whose key
   *  is missing or whose entry is `null` won't show a bar. */
  progressByField?: Record<string, DailyGoalProgress | null>;
}

/** Per-amount (Calculated) values as one compact table: a line per field with this log's value, the rate,
 *  a daily-goal bar with its +% and today's after / goal. */
export function CalculatedMetadataFields({
  amountField,
  defaultMetadata,
  rateBasis,
  fields,
  metadataValues,
  calculatedMetadataValues,
  progressByField,
  style,
}: CalculatedMetadataFieldsProps) {
  if (fields.length === 0) return null;
  const hasProgress = fields.some(field => progressByField?.[field.key]);

  return (
    <View style={[styles.table, style]}>
      <View style={styles.row}>
        <Text style={[styles.head, styles.nameCol]}>Nutrient</Text>
        <Text style={[styles.head, styles.valueCol, styles.right]}>This log</Text>
        <Text
          style={[styles.head, styles.rateCol, styles.right]}
          numberOfLines={1}
        >
          /{formatMetadataAmountBasis(amountField, rateBasis)}
        </Text>
        <Text style={[styles.head, styles.barCol]}>{hasProgress ? 'Today' : ''}</Text>
        {hasProgress && <Text style={[styles.head, styles.goalCol, styles.right]}>after / goal</Text>}
      </View>
      {fields.map(field => {
        const value = calculatedMetadataValues[field.key] ?? Number(metadataValues[field.key] ?? 0);
        const progress = progressByField?.[field.key];
        const unit = getMetadataFieldUnit(field);

        return (
          <View
            key={field.key}
            style={[styles.row, styles.fieldRow]}
          >
            <Text
              style={[styles.name, styles.nameCol]}
              numberOfLines={1}
            >
              {field.label}
            </Text>
            <Text
              style={[styles.valueCol, styles.right]}
              numberOfLines={1}
            >
              <Text style={styles.value}>{formatCompactNumber(Number(value) || 0)}</Text>
              {unit ? <Text style={styles.unit}> {unit}</Text> : null}
            </Text>
            <Text
              style={[styles.rate, styles.rateCol, styles.right]}
              numberOfLines={1}
            >
              {formatCompactNumber(defaultMetadata?.[field.key] ?? 0)}
            </Text>
            <View style={[styles.barCol, styles.barWrap]}>
              {progress && (
                <>
                  <View style={styles.bar}>
                    <DailyGoalProgressBar
                      current={progress.current}
                      after={progress.after}
                      goal={progress.goal}
                    />
                  </View>
                  <Text
                    style={styles.delta}
                    numberOfLines={1}
                  >
                    +{progress.deltaPercent}%
                  </Text>
                </>
              )}
            </View>
            {hasProgress && (
              <Text
                style={[styles.goalCol, styles.right]}
                numberOfLines={1}
              >
                {progress && (
                  <>
                    <Text style={styles.after}>{formatCompactNumber(progress.after)}</Text>
                    <Text style={styles.goal}> / {formatCompactNumber(progress.goal)}</Text>
                  </>
                )}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  table: {
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border.default,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  fieldRow: {
    paddingVertical: 7,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border.default,
  },
  head: {
    color: Colors.text.faint,
    fontSize: 10,
    fontWeight: '600',
  },
  right: {
    textAlign: 'right',
  },
  nameCol: {
    width: 72,
    flexShrink: 0,
  },
  valueCol: {
    minWidth: 54,
    flexShrink: 0,
  },
  rateCol: {
    minWidth: 34,
    flexShrink: 0,
  },
  barCol: {
    flex: 1,
    minWidth: 0,
  },
  goalCol: {
    minWidth: 68,
    flexShrink: 0,
  },
  name: {
    color: Colors.text.light,
    fontSize: 12,
    fontWeight: '600',
  },
  value: {
    color: Colors.text.primary,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  unit: {
    color: Colors.text.faint,
    fontSize: 10,
  },
  rate: {
    color: Colors.text.faint,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  barWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  bar: {
    flex: 1,
  },
  delta: {
    color: Colors.type.desirable,
    fontSize: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    minWidth: 26,
    flexShrink: 0,
    textAlign: 'right',
  },
  after: {
    color: Colors.type.desirable,
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  goal: {
    color: Colors.text.faint,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
});
