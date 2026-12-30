import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Button } from '../../../components/button';
import { CuePicker } from '../../../components/cues/cue-picker';
import { DatePicker } from '../../../components/date-picker';
import { Text, TextInput } from '../../../components/text';
import { useIsLandscape, useMeasuredWidth } from '../../../hooks/use-wide-layout';
import { useBehaviorStore } from '../../../store/behavior-store';
import { Colors } from '../../../utils/colors';
import { formatMetadataFieldLabel, getMetadataFieldCalculation } from '../../../utils/metadata-calculation-utils';
import { getSubColor } from '../../../utils/sub-behavior-utils';
import { findTaskForNotes, notesEqualTaskTitle } from '../../../utils/task-match-utils';
import { formatDuration } from '../../../utils/time-utils';
import { TIME_ROW_MAX, timeRowInPane } from '../../../utils/wide-layout-utils';
import { BehaviorMetadataFields } from './behavior-metadata-fields';
import { QueuesNextSection } from './queues-next-section';
import { SavedAgeBanner } from './saved-age-banner';
import { StackedBehaviorsSection } from './stacked-behaviors-section';
import { SubTagSheet } from './sub-tag-sheet';
import type { BehaviorLogFormModel } from './use-behavior-log-form';

interface Props {
  form: BehaviorLogFormModel;
}

export function BehaviorLogForm({ form }: Props) {
  const [splitOpen, setSplitOpen] = useState(false);
  const {
    applyEndSeconds,
    applyStartSeconds,
    behavior,
    amountField,
    calculatedMetadataFields,
    calculatedMetadataValues,
    durationMs,
    editLogId,
    endsNextDay,
    existingLog,
    handleSplitDone: onSplitDone,
    endHour,
    endMinute,
    endSecond,
    amountOptedOut,
    handleCollapseTime,
    handleInputBlur,
    visibleMetadataFields,
    metadataValues,
    notes,
    notesRef,
    progressByField,
    renderTimePicker,
    savedAt,
    savedMomentUsed,
    selectedCues,
    selectedDate,
    setFormulaTyped,
    setMetadataValues,
    setNotes,
    setSelectedDate,
    setSubId,
    showTimeRange,
    showSeconds,
    startHour,
    startMinute,
    startSecond,
    subId,
    subs,
    todayStr,
    toggleCue,
    toggleSavedMoment,
    typedFormulaKeys,
    metadataFields,
  } = form;
  const canSplit =
    subs.length > 1 &&
    existingLog?.endTimestamp != null &&
    existingLog.endTimestamp - existingLog.timestamp >= 2 * 60_000;
  const tasks = useBehaviorStore(state => state.tasks);
  const taskField = metadataFields.find(field => field.type === 'task');
  const linkedTaskId = taskField ? metadataValues[taskField.key] : undefined;
  /** Under Notes: "Link to <task>?" when the notes name a task, or "Clear notes" once they only repeat it. */
  const notesTaskHint = useMemo(() => {
    if (!taskField || !notes.trim()) return undefined;
    if (linkedTaskId) {
      const linked = tasks.find(task => task.id === linkedTaskId);
      if (!linked || !notesEqualTaskTitle(notes, linked.title)) return undefined;
      return { kind: 'clear' as const, label: 'Same as the task name · Clear notes', onPress: () => setNotes('') };
    }
    const match = findTaskForNotes(notes, tasks);
    if (!match) return undefined;
    return {
      kind: 'link' as const,
      icon: match.task.icon,
      label: `Link to ${match.task.title}?`,
      onPress: () => setMetadataValues(prev => ({ ...prev, [taskField.key]: match.task.id })),
    };
  }, [linkedTaskId, notes, setMetadataValues, setNotes, taskField, tasks]);
  /** Most used cues on this behaviour's logs come first in each folded cue row. */
  const cueUsage = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const log of behavior.logs) for (const ref of log.cues ?? []) counts[ref] = (counts[ref] ?? 0) + 1;
    return counts;
  }, [behavior.logs]);

  const landscape = useIsLandscape();
  const [bodyWidth, onBodyLayout] = useMeasuredWidth();
  const twoPane = landscape;
  const stripInPane = timeRowInPane(landscape, bodyWidth);

  const timeRow = (
    <>
      {savedAt != null && !editLogId && (
        <SavedAgeBanner
          savedAt={savedAt}
          used={savedMomentUsed}
          onToggleUse={showTimeRange ? undefined : toggleSavedMoment}
        />
      )}

      {/* One row: Date · Start · duration · End (or Date · Time for a single-time log). */}
      <View style={[styles.timeStrip, landscape && !stripInPane && styles.timeStripCapped]}>
        <DatePicker
          selectedDate={selectedDate}
          maxDate={todayStr}
          onSelect={setSelectedDate}
          compact
        />
        {showTimeRange ? (
          <>
            {renderTimePicker('Start', startHour, startMinute, startSecond, applyStartSeconds, { compact: true })}
            <View style={styles.stripDuration}>
              <Text
                style={styles.stripDurationText}
                numberOfLines={1}
              >
                {formatDuration(durationMs, showSeconds)}
              </Text>
              <View style={styles.stripDurationLine} />
            </View>
            {renderTimePicker('End', endHour, endMinute, endSecond, applyEndSeconds, {
              compact: true,
              suffix: endsNextDay ? '+1' : undefined,
            })}
          </>
        ) : (
          renderTimePicker('Time', endHour, endMinute, endSecond, applyEndSeconds, { compact: true })
        )}
        {!showTimeRange && (
          <Pressable
            onPress={() => applyEndSeconds(Math.max(0, endHour * 3600 + endMinute * 60 + endSecond - 60))}
            accessibilityRole="button"
            accessibilityLabel="Go back 1 minute"
            style={({ pressed }) => [styles.minusMinute, pressed && styles.pressed]}
          >
            <Text
              style={styles.minusMinuteText}
              numberOfLines={1}
            >
              -1m
            </Text>
          </Pressable>
        )}
      </View>
    </>
  );

  return (
    <View style={styles.flex}>
      <KeyboardAvoidingView
        behavior="padding"
        style={styles.flex}
      >
        {!stripInPane && <View style={styles.fixedTop}>{timeRow}</View>}
        <ScrollView
          onLayout={onBodyLayout}
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          keyboardShouldPersistTaps="handled"
          // Android ignores "interactive": swiping the form is how the keyboard gets put away.
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          // No removeClippedSubviews: on Android it detaches the focused input as the keyboard resizes the form,
          // and re-attaching it opens the keyboard again in a loop.
        >
          {twoPane ? (
            // Wide windows: For, metadata, stack and notes on the left; cues on the right
            <View style={styles.panes}>
              <View style={styles.pane}>
                {stripInPane && <View style={styles.paneTop}>{timeRow}</View>}
                {subs.length > 0 && (
                  <>
                    <Text style={styles.sectionLabel}>For</Text>
                    <View style={styles.subRow}>
                      {subs.map(sub => {
                        const active = sub.id === subId;
                        const color = getSubColor(behavior, sub.id);
                        return (
                          <Pressable
                            key={sub.id}
                            style={({ pressed }) => [
                              styles.subChip,
                              active && { backgroundColor: `${color}22`, borderColor: color },
                              pressed && styles.pressed,
                            ]}
                            onPress={() => setSubId(sub.id)}
                            accessibilityRole="radio"
                            accessibilityState={{ checked: active }}
                            accessibilityLabel={`For ${sub.name}`}
                          >
                            {sub.icon ? (
                              <AppIcon
                                value={sub.icon}
                                size={14}
                              />
                            ) : null}
                            <Text
                              style={[styles.subChipText, active && { color }]}
                              numberOfLines={1}
                            >
                              {sub.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                      {canSplit && (
                        <Pressable
                          style={({ pressed }) => [styles.subChip, styles.splitChip, pressed && styles.pressed]}
                          onPress={() => setSplitOpen(true)}
                          accessibilityRole="button"
                          accessibilityLabel="Split this log between two subs"
                        >
                          <Ionicons
                            name="cut-outline"
                            size={16}
                            color={Colors.text.light}
                          />
                        </Pressable>
                      )}
                    </View>
                  </>
                )}

                {visibleMetadataFields.length > 0 && (
                  <View style={styles.metadataHeader}>
                    <Text style={[styles.sectionLabel, styles.metadataSectionLabel]}>Metadata</Text>
                  </View>
                )}
                <BehaviorMetadataFields
                  behavior={behavior}
                  fields={metadataFields}
                  amountField={amountField}
                  amountOptedOut={amountOptedOut}
                  values={metadataValues}
                  onChange={setMetadataValues}
                  typedFormulaKeys={typedFormulaKeys}
                  onFormulaTypedChange={setFormulaTyped}
                  calculatedValues={calculatedMetadataValues}
                  progressByField={progressByField}
                  onFocus={handleCollapseTime}
                  onBlur={handleInputBlur}
                  notes={notes}
                  autoFocus={!editLogId}
                />

                {!editLogId && (
                  <View style={visibleMetadataFields.length > 0 && styles.stackAfterMetadata}>
                    <StackedBehaviorsSection form={form} />
                  </View>
                )}
                <QueuesNextSection form={form} />

                <Text style={styles.sectionLabel}>Notes</Text>
                <TextInput
                  ref={notesRef}
                  style={styles.notesInput}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Optional notes..."
                  placeholderTextColor={Colors.text.dim}
                  multiline
                  maxLength={500}
                  textAlignVertical="top"
                  onFocus={handleCollapseTime}
                />
                {notesTaskHint ? (
                  <Pressable
                    style={({ pressed }) => [styles.notesHint, pressed && styles.pressed]}
                    onPress={notesTaskHint.onPress}
                    accessibilityRole="button"
                  >
                    {notesTaskHint.icon ? (
                      <AppIcon
                        value={notesTaskHint.icon}
                        size={14}
                      />
                    ) : (
                      <Ionicons
                        name={notesTaskHint.kind === 'link' ? 'link-outline' : 'close-circle-outline'}
                        size={15}
                        color={Colors.text.light}
                      />
                    )}
                    <Text
                      style={styles.notesHintText}
                      numberOfLines={1}
                    >
                      {notesTaskHint.label}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
              <View style={styles.pane}>
                <Text
                  style={[
                    styles.sectionLabel,
                    visibleMetadataFields.length > 0 && !!editLogId && styles.cuesLabelAfterMetadata,
                    twoPane && styles.noTopMargin,
                  ]}
                >
                  Cues
                </Text>
                <View style={styles.cuePicker}>
                  <CuePicker
                    selected={selectedCues}
                    onToggle={toggleCue}
                    usage={cueUsage}
                    compact
                  />
                </View>
              </View>
            </View>
          ) : (
            <>
              {subs.length > 0 && (
                <>
                  <Text style={styles.sectionLabel}>For</Text>
                  <View style={styles.subRow}>
                    {subs.map(sub => {
                      const active = sub.id === subId;
                      const color = getSubColor(behavior, sub.id);
                      return (
                        <Pressable
                          key={sub.id}
                          style={({ pressed }) => [
                            styles.subChip,
                            active && { backgroundColor: `${color}22`, borderColor: color },
                            pressed && styles.pressed,
                          ]}
                          onPress={() => setSubId(sub.id)}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: active }}
                          accessibilityLabel={`For ${sub.name}`}
                        >
                          {sub.icon ? (
                            <AppIcon
                              value={sub.icon}
                              size={14}
                            />
                          ) : null}
                          <Text
                            style={[styles.subChipText, active && { color }]}
                            numberOfLines={1}
                          >
                            {sub.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                    {canSplit && (
                      <Pressable
                        style={({ pressed }) => [styles.subChip, styles.splitChip, pressed && styles.pressed]}
                        onPress={() => setSplitOpen(true)}
                        accessibilityRole="button"
                        accessibilityLabel="Split this log between two subs"
                      >
                        <Ionicons
                          name="cut-outline"
                          size={16}
                          color={Colors.text.light}
                        />
                      </Pressable>
                    )}
                  </View>
                </>
              )}

              {visibleMetadataFields.length > 0 && (
                <View style={styles.metadataHeader}>
                  <Text style={[styles.sectionLabel, styles.metadataSectionLabel]}>Metadata</Text>
                </View>
              )}
              <BehaviorMetadataFields
                behavior={behavior}
                fields={metadataFields}
                amountField={amountField}
                amountOptedOut={amountOptedOut}
                values={metadataValues}
                onChange={setMetadataValues}
                typedFormulaKeys={typedFormulaKeys}
                onFormulaTypedChange={setFormulaTyped}
                calculatedValues={calculatedMetadataValues}
                progressByField={progressByField}
                onFocus={handleCollapseTime}
                onBlur={handleInputBlur}
                notes={notes}
                autoFocus={!editLogId}
              />

              {!editLogId && (
                <View style={visibleMetadataFields.length > 0 && styles.stackAfterMetadata}>
                  <StackedBehaviorsSection form={form} />
                </View>
              )}
              <QueuesNextSection form={form} />

              <Text
                style={[
                  styles.sectionLabel,
                  visibleMetadataFields.length > 0 && !!editLogId && styles.cuesLabelAfterMetadata,
                ]}
              >
                Cues
              </Text>
              <View style={styles.cuePicker}>
                <CuePicker
                  selected={selectedCues}
                  onToggle={toggleCue}
                  usage={cueUsage}
                  compact
                />
              </View>

              <Text style={styles.sectionLabel}>Notes</Text>
              <TextInput
                ref={notesRef}
                style={styles.notesInput}
                value={notes}
                onChangeText={setNotes}
                placeholder="Optional notes..."
                placeholderTextColor={Colors.text.dim}
                multiline
                maxLength={500}
                textAlignVertical="top"
                onFocus={handleCollapseTime}
              />
              {notesTaskHint ? (
                <Pressable
                  style={({ pressed }) => [styles.notesHint, pressed && styles.pressed]}
                  onPress={notesTaskHint.onPress}
                  accessibilityRole="button"
                >
                  {notesTaskHint.icon ? (
                    <AppIcon
                      value={notesTaskHint.icon}
                      size={14}
                    />
                  ) : (
                    <Ionicons
                      name={notesTaskHint.kind === 'link' ? 'link-outline' : 'close-circle-outline'}
                      size={15}
                      color={Colors.text.light}
                    />
                  )}
                  <Text
                    style={styles.notesHintText}
                    numberOfLines={1}
                  >
                    {notesTaskHint.label}
                  </Text>
                </Pressable>
              ) : null}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
      {splitOpen && existingLog && (
        <SubTagSheet
          behavior={behavior}
          log={existingLog}
          startSplit
          onSplit={onSplitDone}
          onClose={() => setSplitOpen(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panes: { flexDirection: 'row', alignItems: 'flex-start', gap: 24 },
  pane: { flex: 1, flexBasis: 0, minWidth: 0 },
  noTopMargin: { marginTop: 0 },
  flex: { flex: 1 },
  fixedTop: {
    paddingTop: 6,
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  timeStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 8,
    borderRadius: 14,
    backgroundColor: Colors.bg.card,
  },
  timeStripCapped: { width: '100%', maxWidth: TIME_ROW_MAX },
  paneTop: { marginBottom: 16 },
  minusMinute: {
    minWidth: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: Colors.bg.input,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  minusMinuteText: {
    color: Colors.text.light,
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 0,
  },
  stripDuration: {
    minWidth: 48,
    alignItems: 'center',
    gap: 3,
  },
  stripDurationText: {
    color: Colors.type.desirable,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  stripDurationLine: {
    width: 32,
    height: 2,
    borderRadius: 1,
    backgroundColor: Colors.border.default,
  },
  subRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 20,
  },
  subChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 34,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.border.default,
    backgroundColor: Colors.bg.card,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  subChipText: {
    color: Colors.text.muted,
    fontSize: 13,
    fontWeight: '600',
  },
  splitChip: {
    paddingHorizontal: 12,
  },
  pressed: {
    opacity: 0.7,
  },
  notesHint: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    gap: 6,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.border.default,
  },
  notesHintText: {
    flexShrink: 1,
    color: Colors.text.light,
    fontSize: 13,
    fontWeight: '600',
  },
  sectionLabel: {
    color: Colors.text.light,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  metadataHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  metadataSectionLabel: {
    marginBottom: 0,
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    paddingHorizontal: 16,
    paddingBottom: 120,
  },
  cuesLabelAfterMetadata: {
    marginTop: 20,
  },
  stackAfterMetadata: {
    marginTop: 20,
  },
  cuePicker: {
    marginBottom: 20,
  },
  notesInput: {
    minHeight: 120,
    borderRadius: 12,
    backgroundColor: Colors.bg.card,
    color: Colors.text.primary,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    lineHeight: 22,
  },
});
