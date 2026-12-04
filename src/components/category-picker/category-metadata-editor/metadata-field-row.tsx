import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import type {
  Category,
  MetadataField,
  MetadataFieldCalculation,
  MetadataFieldListDisplay,
  MetadataFieldType,
} from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { getMetadataFieldCalculation } from '../../../utils/metadata-calculation-utils';
import { canFieldHaveFormula, getBaseUnitsSummary, getFieldFormula } from '../../../utils/metadata-formula-utils';
import { METADATA_FIELD_TYPE_LABELS } from '../../../utils/metadata-link-utils';
import {
  getMetadataFieldListDisplay,
  METADATA_CALCULATION_LABELS,
  METADATA_LIST_DISPLAY_LABELS,
} from '../../../utils/metadata-list-display-utils';
import { Text, TextInput } from '../../text';
import { CalculationPill } from './calculation-pill';
import { FormulaEditor } from './formula-editor';
import { SharedCategoriesRow } from './shared-categories-row';

const METADATA_FIELD_ROW_LAYOUT = LinearTransition.duration(220);

const CALCULATION_OPTIONS: MetadataFieldCalculation[] = ['manual', 'amount', 'per100'];
const LIST_DISPLAY_OPTIONS: MetadataFieldListDisplay[] = ['big', 'bar', 'text', 'hidden'];
const LINK_LIST_DISPLAY_OPTIONS: MetadataFieldListDisplay[] = ['text', 'hidden'];
const FIELD_TYPE_OPTIONS: MetadataFieldType[] = ['number', 'task', 'behavior', 'person'];

interface MetadataFieldRowProps {
  field: MetadataField;
  /** Every field of the category, for the formula and the Base unit. */
  fields: MetadataField[];
  index: number;
  isLast: boolean;
  expanded: boolean;
  barColor?: string;
  onToggleExpanded: (key: string) => void;
  onLabelChange: (index: number, value: string) => void;
  onDailyGoalChange: (index: number, value: string) => void;
  onUnitChange: (index: number, value: string) => void;
  onCalculationChange: (index: number, calculation: MetadataFieldCalculation) => void;
  onListDisplayChange: (index: number, listDisplay: MetadataFieldListDisplay) => void;
  onTypeChange: (index: number, type: MetadataFieldType) => void;
  onFormulaChange: (index: number, formula: string | undefined) => void;
  onUnitFromBaseChange: (index: number, unitFromBase: boolean) => void;
  onMove: (index: number, offset: number) => void;
  onRemove: (index: number) => void;
  isSorting: boolean;
  /** Other categories this field can also live in. */
  otherCategories: Category[];
  sharedIds: string[];
  onToggleShared: (fieldKey: string, categoryId: string) => void;
}

export function MetadataFieldRow({
  field,
  fields,
  index,
  isLast,
  expanded,
  barColor,
  onToggleExpanded,
  onLabelChange,
  onDailyGoalChange,
  onUnitChange,
  onCalculationChange,
  onListDisplayChange,
  onTypeChange,
  onFormulaChange,
  onUnitFromBaseChange,
  onMove,
  onRemove,
  isSorting,
  otherCategories,
  sharedIds,
  onToggleShared,
}: MetadataFieldRowProps) {
  const type = field.type ?? 'number';
  const isLink = type !== 'number';
  const calculation = field.calculation ?? 'manual';
  const listDisplay = getMetadataFieldListDisplay(field);
  const showEditor = expanded && !isSorting;
  const hasFormula = getFieldFormula(field) != null;
  const baseUnits = getBaseUnitsSummary(fields);
  /** "Base" unit: only Manual number fields, and only when the category has a Base field with a unit. */
  const canUseBaseUnit = !isLink && getMetadataFieldCalculation(field) === 'manual' && baseUnits !== '';
  const unitFromBase = canUseBaseUnit && field.unitFromBase === true;
  const summaryUnit = unitFromBase ? baseUnits : field.unit;

  return (
    <Animated.View
      layout={METADATA_FIELD_ROW_LAYOUT}
      style={[styles.fieldRow, showEditor && styles.fieldRowExpanded]}
    >
      <Pressable
        style={styles.summaryRow}
        onPress={() => onToggleExpanded(field.key)}
        disabled={isSorting}
        accessibilityRole="button"
        accessibilityLabel={`${showEditor ? 'Collapse' : 'Edit'} ${field.label || 'field'}`}
        accessibilityState={{ expanded: showEditor }}
      >
        <Text
          style={[styles.summaryLabel, !field.label && styles.summaryLabelEmpty]}
          numberOfLines={1}
        >
          {field.label || 'New field'}
          {summaryUnit ? <Text style={styles.summaryUnit}> {summaryUnit}</Text> : null}
        </Text>
        {!showEditor && (
          <View style={styles.tags}>
            {field.dailyGoal != null ? <Text style={styles.tag}>Goal: {field.dailyGoal}</Text> : null}
            <Text style={styles.tag}>
              {isLink ? METADATA_FIELD_TYPE_LABELS[type] : METADATA_CALCULATION_LABELS[calculation]}
            </Text>
            {hasFormula ? <Text style={[styles.tag, styles.tagFormula]}>ƒ</Text> : null}
            <Text
              style={[
                styles.tag,
                listDisplay === 'big' && styles.tagBig,
                listDisplay === 'bar' && barColor != null && [styles.tagBar, { backgroundColor: barColor }],
              ]}
            >
              {METADATA_LIST_DISPLAY_LABELS[listDisplay]}
            </Text>
          </View>
        )}
        {isSorting ? (
          <View style={styles.reorderButtons}>
            <Pressable
              accessibilityLabel={`Move ${field.label || 'field'} up`}
              disabled={index === 0}
              onPress={() => onMove(index, -1)}
              style={styles.actionButton}
            >
              <Ionicons
                name="chevron-up"
                size={17}
                color={index === 0 ? Colors.text.faint : Colors.text.light}
              />
            </Pressable>
            <Pressable
              accessibilityLabel={`Move ${field.label || 'field'} down`}
              disabled={isLast}
              onPress={() => onMove(index, 1)}
              style={styles.actionButton}
            >
              <Ionicons
                name="chevron-down"
                size={17}
                color={isLast ? Colors.text.faint : Colors.text.light}
              />
            </Pressable>
          </View>
        ) : (
          <Ionicons
            name={showEditor ? 'chevron-up' : 'chevron-forward'}
            size={16}
            color={Colors.text.faint}
          />
        )}
      </Pressable>

      {showEditor && (
        <View style={styles.editor}>
          <View style={styles.optionGroup}>
            <Text style={styles.optionLabel}>Holds</Text>
            <View style={styles.pillRow}>
              {FIELD_TYPE_OPTIONS.map(option => (
                <CalculationPill
                  key={option}
                  label={METADATA_FIELD_TYPE_LABELS[option]}
                  active={type === option}
                  onPress={() => onTypeChange(index, option)}
                />
              ))}
            </View>
          </View>
          <View style={styles.inputRow}>
            <TextInput
              style={[styles.fieldInput, styles.labelInput]}
              placeholder="Label"
              placeholderTextColor={Colors.text.faint}
              value={field.label}
              onChangeText={v => onLabelChange(index, v)}
            />
            {isLink ? null : (
              <TextInput
                style={[styles.fieldInput, styles.dailyGoalInput]}
                placeholder="Daily goal"
                placeholderTextColor={Colors.text.faint}
                value={field.dailyGoal != null ? String(field.dailyGoal) : ''}
                onChangeText={v => onDailyGoalChange(index, v)}
                keyboardType="decimal-pad"
                returnKeyType="done"
              />
            )}
            {isLink || unitFromBase ? null : (
              <TextInput
                style={[styles.fieldInput, styles.unitInput]}
                placeholder="Unit"
                placeholderTextColor={Colors.text.faint}
                value={field.unit ?? ''}
                onChangeText={v => onUnitChange(index, v)}
              />
            )}
            {canUseBaseUnit ? (
              <Pressable
                onPress={() => onUnitFromBaseChange(index, !unitFromBase)}
                style={[styles.baseUnitChip, unitFromBase && styles.baseUnitChipActive]}
                accessibilityRole="button"
                accessibilityLabel={unitFromBase ? 'Type your own unit' : "Use the behavior's Base unit"}
                accessibilityState={{ selected: unitFromBase }}
              >
                <Text
                  style={[styles.baseUnitText, unitFromBase && styles.baseUnitTextActive]}
                  numberOfLines={1}
                >
                  {unitFromBase ? 'Base ✕' : 'Base'}
                </Text>
              </Pressable>
            ) : null}
          </View>
          {unitFromBase ? (
            <Text style={styles.hint}>Unit follows the behavior's Base: {baseUnits.replace(' · ', ' or ')}.</Text>
          ) : null}
          {isLink ? null : (
            <View style={styles.optionGroup}>
              <Text style={styles.optionLabel}>Value</Text>
              <View style={styles.pillRow}>
                {CALCULATION_OPTIONS.map(option => (
                  <CalculationPill
                    key={option}
                    label={METADATA_CALCULATION_LABELS[option]}
                    active={calculation === option}
                    onPress={() => onCalculationChange(index, option)}
                  />
                ))}
              </View>
            </View>
          )}
          {canFieldHaveFormula(field) ? (
            <FormulaEditor
              field={field}
              fields={fields}
              index={index}
              onFormulaChange={onFormulaChange}
            />
          ) : null}
          <View style={styles.optionGroup}>
            <Text style={styles.optionLabel}>In log list</Text>
            <View style={styles.pillRow}>
              {(isLink ? LINK_LIST_DISPLAY_OPTIONS : LIST_DISPLAY_OPTIONS).map(option => (
                <CalculationPill
                  key={option}
                  label={isLink && option === 'text' ? 'Show' : METADATA_LIST_DISPLAY_LABELS[option]}
                  active={listDisplay === option}
                  onPress={() => onListDisplayChange(index, option)}
                />
              ))}
            </View>
          </View>
          <SharedCategoriesRow
            categories={otherCategories}
            selectedIds={sharedIds}
            onToggle={categoryId => onToggleShared(field.key, categoryId)}
          />
          <Pressable
            onPress={() => onRemove(index)}
            style={({ pressed }) => [styles.deleteButton, pressed && styles.deleteButtonPressed]}
            accessibilityRole="button"
            accessibilityLabel={`Delete ${field.label || 'field'}`}
          >
            <Text style={styles.deleteLabel}>Delete field</Text>
          </Pressable>
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fieldRow: {
    backgroundColor: Colors.bg.card,
    borderWidth: 1,
    borderColor: Colors.border.default,
    borderRadius: 14,
  },
  fieldRowExpanded: {
    borderColor: Colors.border.light,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  summaryLabel: {
    flex: 1,
    color: Colors.text.primary,
    fontSize: 15,
    fontWeight: '600',
  },
  summaryLabelEmpty: {
    color: Colors.text.faint,
  },
  summaryUnit: {
    color: Colors.text.muted,
    fontSize: 13,
    fontWeight: '400',
  },
  tags: {
    flexDirection: 'row',
    gap: 5,
  },
  tag: {
    color: Colors.text.light,
    backgroundColor: Colors.bg.input,
    borderRadius: 6,
    overflow: 'hidden',
    paddingHorizontal: 7,
    paddingVertical: 3,
    fontSize: 11,
    fontWeight: '600',
  },
  tagBig: {
    backgroundColor: Colors.text.lightest,
    color: Colors.bg.primary,
  },
  tagBar: {
    color: Colors.bg.primary,
  },
  tagFormula: {
    color: Colors.type.desirable,
  },
  baseUnitChip: {
    height: 46,
    minWidth: 52,
    borderRadius: 11,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border.default,
  },
  baseUnitChipActive: {
    minWidth: 76,
    borderColor: Colors.type.desirable,
    backgroundColor: Colors.bg.input,
  },
  baseUnitText: {
    color: Colors.text.light,
    fontSize: 13,
    fontWeight: '600',
  },
  baseUnitTextActive: {
    color: Colors.type.desirable,
  },
  hint: {
    color: Colors.text.faint,
    fontSize: 12,
    paddingLeft: 4,
    marginTop: -4,
  },
  editor: {
    gap: 10,
    paddingHorizontal: 11,
    paddingBottom: 11,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 9,
  },
  fieldInput: {
    height: 46,
    backgroundColor: Colors.bg.input,
    color: Colors.text.primary,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 0,
    fontSize: 15,
    fontWeight: '600',
    minWidth: 0,
  },
  labelInput: {
    flex: 1,
  },
  dailyGoalInput: {
    width: 92,
    textAlign: 'center',
  },
  unitInput: {
    width: 56,
    textAlign: 'center',
  },
  optionGroup: {
    gap: 5,
  },
  optionLabel: {
    color: Colors.text.muted,
    fontSize: 11,
    fontWeight: '600',
    paddingLeft: 4,
  },
  pillRow: {
    flexDirection: 'row',
    backgroundColor: Colors.bg.primary,
    borderRadius: 11,
    overflow: 'hidden',
    padding: 3,
  },
  deleteButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.status.danger,
  },
  deleteButtonPressed: {
    opacity: 0.7,
  },
  deleteLabel: {
    color: Colors.type.undesirable,
    fontSize: 13,
    fontWeight: '700',
  },
  reorderButtons: {
    flexDirection: 'row',
  },
  actionButton: {
    padding: 3,
  },
});
