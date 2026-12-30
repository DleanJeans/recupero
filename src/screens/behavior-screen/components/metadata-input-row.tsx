import React from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { DailyGoalProgressBar } from '../../../components/daily-goal-progress-bar';
import { Text, TextInput } from '../../../components/text';
import { useAutoFocus } from '../../../hooks/use-auto-focus';
import type { MetadataField } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import type { DailyGoalProgress } from '../../../utils/metadata-calculation-utils';
import { evaluateDecimalInput, sanitizeDecimalInput } from '../../../utils/metadata-calculation-utils';
import { getFieldLinkType } from '../../../utils/metadata-link-utils';
import type { RecentFieldValue } from '../../../utils/recent-metadata-values';
import { LastValueChips } from './last-value-chips';
import { LinkMetadataRow } from './link-metadata-row';

interface MetadataInputRowProps {
  field: MetadataField;
  value: string;
  label: string;
  onChange: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  onFocus: () => void;
  onBlur: () => void;
  style?: StyleProp<ViewStyle>;
  /** When set and the field has a `dailyGoal`, render a small progress bar
   *  under the input showing today's progress and the after-log delta. */
  progress?: DailyGoalProgress | null;
  /** Behavior the log is for; used by Behavior link fields. */
  behaviorId?: string;
  /** The log's notes, for the Task picker's suggestion. */
  notes?: string;
  /** Values this field had in the latest logs, newest first. */
  recentValues?: RecentFieldValue[];
  /** Open the keyboard on this field when it appears. */
  autoFocus?: boolean;
}

export function MetadataInputRow({
  field,
  value,
  label,
  onChange,
  onFocus,
  onBlur,
  progress,
  style,
  behaviorId,
  notes,
  recentValues,
  autoFocus,
}: MetadataInputRowProps) {
  const inputRef = useAutoFocus(autoFocus);
  const linkType = getFieldLinkType(field);
  if (linkType) {
    return (
      <LinkMetadataRow
        field={field}
        type={linkType}
        value={value}
        onChange={onChange}
        onFocus={onFocus}
        behaviorId={behaviorId}
        notes={notes}
        style={style}
      />
    );
  }
  return (
    <View
      key={field.key}
      style={[styles.metadataFieldRow, style]}
    >
      <Text style={styles.metadataFieldLabel}>{label}</Text>
      <TextInput
        ref={inputRef}
        style={styles.metadataInput}
        value={value}
        onChangeText={v => onChange(prev => ({ ...prev, [field.key]: sanitizeDecimalInput(v) }))}
        onFocus={onFocus}
        onBlur={() => {
          onChange(prev => ({ ...prev, [field.key]: evaluateDecimalInput(prev[field.key] ?? '') }));
          onBlur();
        }}
        placeholder="0"
        placeholderTextColor={Colors.text.dim}
        keyboardType="decimal-pad"
        returnKeyType="done"
        maxLength={8}
      />
      {recentValues && (
        <LastValueChips
          values={recentValues}
          current={value}
          onPick={picked => onChange(prev => ({ ...prev, [field.key]: picked }))}
        />
      )}
      {progress && <ProgressIndicator progress={progress} />}
    </View>
  );
}

export function ProgressIndicator({ progress }: { progress: DailyGoalProgress }) {
  return (
    <View style={styles.progressRow}>
      <View style={styles.progressBar}>
        <DailyGoalProgressBar
          current={progress.current}
          after={progress.after}
          goal={progress.goal}
        />
      </View>
      <Text style={styles.progressDelta}>+{progress.deltaPercent}%</Text>
    </View>
  );
}

export const metadataInputRowStyles = StyleSheet.create({
  metadataFieldRow: {
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    padding: 12,
    gap: 6,
    marginBottom: 12,
  },
  metadataFieldLabel: {
    color: Colors.text.muted,
    fontSize: 13,
    fontWeight: '600',
  },
});

const styles = StyleSheet.create({
  ...metadataInputRowStyles,
  metadataInput: {
    backgroundColor: Colors.bg.input,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: Colors.text.primary,
    fontSize: 16,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  progressBar: {
    flex: 1,
  },
  progressDelta: {
    color: Colors.type.desirable,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
