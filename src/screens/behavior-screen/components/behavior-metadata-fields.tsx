import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { BehaviorEntry, MetadataField } from '../../../types/behavior';
import {
  type DailyGoalProgress,
  formatMetadataFieldLabel,
  getMetadataFieldCalculation,
} from '../../../utils/metadata-calculation-utils';
import { getAutoFocusFieldKey, getVisibleMetadataFields } from '../../../utils/metadata-form-utils';
import { resolveFormulaState } from '../../../utils/metadata-formula-utils';
import { getRecentFieldValues, type RecentFieldValue } from '../../../utils/recent-metadata-values';
import { CalculatedMetadataFields } from './calculated-metadata-fields';
import { FormulaMetadataRow } from './formula-metadata-row';
import { MetadataInputRow } from './metadata-input-row';

interface Props {
  behavior: BehaviorEntry;
  /** The category's fields with "Unit from Base" resolved (see getBehaviorFormFields). */
  fields: MetadataField[];
  amountField: MetadataField | undefined;
  amountOptedOut: boolean;
  /** Typed values, keyed by field key. Formula results are worked out here, not stored in them. */
  values: Record<string, string>;
  onChange: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  /** Formula fields in Manual mode. */
  typedFormulaKeys: readonly string[];
  onFormulaTypedChange: (key: string, typed: boolean) => void;
  /** Per-amount values for the current amount (see getFormCalculatedValues). */
  calculatedValues: Record<string, number>;
  onFocus: () => void;
  onBlur?: () => void;
  progressByField?: Record<string, DailyGoalProgress | null>;
  gap?: number;
  /** The log's notes: the Task picker suggests the task they name. */
  notes?: string;
  /** Open the keyboard on the first typed field (a new log). */
  autoFocus?: boolean;
}

const noop = () => {};

/**
 * Every metadata input of one behaviour's log: Base amount, Manual numbers, formula rows, Task/Behavior/Person
 * links and the per-amount (Calculated) values. The main log form and each stacked behaviour's card both render
 * this, so a new field kind or layout change is made here once and can't leave one screen outdated.
 */
export function BehaviorMetadataFields({
  behavior,
  fields,
  amountField,
  amountOptedOut,
  values,
  onChange,
  typedFormulaKeys,
  onFormulaTypedChange,
  calculatedValues,
  onFocus,
  onBlur = noop,
  progressByField,
  gap = 10,
  notes,
  autoFocus,
}: Props) {
  const visibleFields = useMemo(() => getVisibleMetadataFields(fields, amountOptedOut), [amountOptedOut, fields]);
  const { formulaFields, inputKeys } = useMemo(
    () => resolveFormulaState({ fields, amountField, amountOptedOut, values, typedKeys: typedFormulaKeys }),
    [amountField, amountOptedOut, fields, typedFormulaKeys, values],
  );
  /** "Last" chips per field. Worked out once per logs change, not on every keystroke. */
  const recentByField = useMemo(() => {
    const out: Record<string, RecentFieldValue[]> = {};
    for (const field of visibleFields) out[field.key] = getRecentFieldValues(behavior.logs, field.key);
    return out;
  }, [behavior.logs, visibleFields]);
  const calculatedFields = useMemo(
    () =>
      visibleFields.filter(
        field =>
          getMetadataFieldCalculation(field) === 'per100' &&
          !inputKeys.has(field.key) &&
          !formulaFields.some(formulaField => formulaField.key === field.key),
      ),
    [formulaFields, inputKeys, visibleFields],
  );

  // Picked once per behaviour: switching a formula to Manual later must not pull the keyboard to another row.
  const autoFocusKey = useMemo(
    () => (autoFocus ? getAutoFocusFieldKey({ fields, amountField, amountOptedOut, typedFormulaKeys }) : undefined),
    // biome-ignore lint/correctness/useExhaustiveDependencies: see above
    [autoFocus, behavior.id],
  );

  return (
    <View style={[styles.fields, { gap }]}>
      {visibleFields.map(field => {
        const calculation = getMetadataFieldCalculation(field);
        if (calculation === 'amount' && field.key !== amountField?.key) return null;
        // Fields a formula uses are typed inside that formula's row.
        if (inputKeys.has(field.key)) return null;
        if (formulaFields.some(formulaField => formulaField.key === field.key)) {
          return (
            <FormulaMetadataRow
              key={field.key}
              field={field}
              fields={fields}
              values={values}
              onChange={onChange}
              typed={typedFormulaKeys.includes(field.key)}
              onTypedChange={onFormulaTypedChange}
              onFocus={onFocus}
              onBlur={onBlur}
              progress={progressByField?.[field.key]}
              style={styles.fullWidth}
              recentValues={recentByField[field.key]}
              autoFocus={field.key === autoFocusKey}
            />
          );
        }
        if (calculation === 'per100') {
          // All calculated values share one table, placed where the first one is.
          if (field.key !== calculatedFields[0]?.key) return null;
          return (
            <CalculatedMetadataFields
              key="calculated"
              amountField={amountField}
              defaultMetadata={behavior.defaultMetadata}
              rateBasis={behavior.metadataRateBasis}
              fields={calculatedFields}
              metadataValues={values}
              calculatedMetadataValues={calculatedValues}
              progressByField={progressByField}
              style={styles.fullWidth}
            />
          );
        }
        return (
          <MetadataInputRow
            key={field.key}
            field={field}
            value={values[field.key] ?? ''}
            label={formatMetadataFieldLabel(field)}
            onChange={onChange}
            onFocus={onFocus}
            onBlur={onBlur}
            progress={progressByField?.[field.key]}
            behaviorId={behavior.id}
            notes={notes}
            recentValues={recentByField[field.key]}
            style={styles.fullWidth}
            autoFocus={field.key === autoFocusKey}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  fields: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  fullWidth: {
    width: '100%',
    flexGrow: 0,
    flexShrink: 0,
    minWidth: 0,
    marginBottom: 0,
  },
});
