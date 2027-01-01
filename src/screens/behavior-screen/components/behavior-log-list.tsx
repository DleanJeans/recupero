import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useNeedsStore } from '../../../store/needs-store';
import { useSettingsStore } from '../../../store/settings-store';
import type { BehaviorEntry } from '../../../types/behavior';
import { getDayLineLabels, getNewerLogIds, groupLogsByRecency, hideSectionLogs } from '../../../utils/behavior-utils';
import { Colors } from '../../../utils/colors';
import { getLogGapBounds } from '../../../utils/log-utils';
import { getBehaviorRefill } from '../../../utils/need-utils';
import { isTwoMinuteOn } from '../../../utils/sprint-utils';
import { getDecayedLogs, getDecayXpByGap, getShortTargetLogs } from '../../../utils/xp-utils';
import { BehaviorLogItem } from './behavior-log-item';
import { BehaviorTimerRows } from './behavior-timer-rows';
import { DayLine } from './day-line';
import { EnergyRuleCard } from './energy-rule-card';
import { ListToggle } from './list-toggle';
import { LogGap } from './log-gap';

interface BehaviorLogListProps {
  behavior: BehaviorEntry;
  onEditLog: (logId: string) => void;
  /** Tap on a log's sub tag (behaviours with sub-behaviors). */
  onTagLog?: (logId: string) => void;
  /** Content above the logs that scrolls away with the list. */
  header?: React.ReactNode;
  /** One-line log rows (wide windows). */
  compact?: boolean;
}

export function BehaviorLogList({ behavior, onEditLog, onTagLog, header, compact }: BehaviorLogListProps) {
  const dayCutoffHour = useSettingsStore(s => s.dayCutoffHour);
  const showGaps = useSettingsStore(s => s.showLogGaps);
  const setShowGaps = useSettingsStore(s => s.setShowLogGaps);
  const hideRed = useSettingsStore(s => s.hideRedLogs);
  const setHideRed = useSettingsStore(s => s.setHideRedLogs);
  const category = useBehaviorStore(
    useCallback(
      state => (behavior.categoryId ? state.categories.find(c => c.id === behavior.categoryId) : undefined),
      [behavior.categoryId],
    ),
  );
  // The 2-min timer button floats above the Log row (wide rows keep the buttons in their side panel)
  const roomForSprint = useBehaviorStore(state => !compact && isTwoMinuteOn(behavior, state.categories));
  const energyConfig = useNeedsStore(state => state.needs.energy);
  // Only behaviours set (directly or via their category) to refill Energy by duration, e.g. Sleep.
  const energyRefill = useMemo(() => {
    if (!energyConfig.enabled) return undefined;
    const refill = getBehaviorRefill(energyConfig, behavior);
    return refill?.mode === 'duration' ? refill : undefined;
  }, [behavior, energyConfig]);
  const [elapsedTick, setElapsedTick] = useState(0);

  const logs = behavior.logs ?? [];
  const now = useMemo(() => Date.now(), [elapsedTick]);
  const allSections = useMemo(() => groupLogsByRecency(logs), [logs]);
  const newerLogIds = useMemo(() => getNewerLogIds(allSections), [allSections]);
  // Shown red: logs that lost their XP to decay, and Sleep days (today too) still short of the hours target.
  const decayedLogIds = useMemo(
    () =>
      new Set(
        [...getDecayedLogs(behavior, now, dayCutoffHour), ...getShortTargetLogs(behavior, dayCutoffHour)].map(
          log => log.id,
        ),
      ),
    [behavior, dayCutoffHour, now],
  );
  const sections = useMemo(
    () => (hideRed ? hideSectionLogs(allSections, decayedLogIds) : allSections),
    [allSections, decayedLogIds, hideRed],
  );
  const dayLabels = useMemo(() => getDayLineLabels(sections), [sections]);
  const allHidden = logs.length > 0 && sections.every(section => section.data.length === 0);
  const lostByGap = useMemo(() => getDecayXpByGap(behavior, now, dayCutoffHour), [behavior, dayCutoffHour, now]);
  const metadataFields = category?.metadataFields;

  useEffect(() => {
    const interval = setInterval(() => setElapsedTick(t => t + 1), 60000);
    return () => clearInterval(interval);
  }, []);

  const renderItem = useCallback(
    ({
      item,
      index,
      section,
    }: {
      item: BehaviorEntry['logs'][number];
      index: number;
      section: { data: BehaviorEntry['logs'] };
    }) => {
      const dayLabel = dayLabels.get(item.id);
      // The log shown just above, which for a day's first log may sit in the section before.
      const newer =
        index > 0 ? section.data[index - 1] : sections[sections.findIndex(s => s === section) - 1]?.data.at(-1);
      const gap =
        showGaps && newer && newerLogIds.get(item.id) === newer.id
          ? { ...getLogGapBounds(item, newer), lostXp: lostByGap.get(item.id) }
          : undefined;

      return (
        <>
          {dayLabel ? (
            <DayLine
              label={dayLabel}
              gap={gap}
              first={index === 0}
            />
          ) : gap && index > 0 ? (
            <LogGap {...gap} />
          ) : null}
          <BehaviorLogItem
            behavior={behavior}
            log={item}
            metadataFields={metadataFields}
            elapsedTick={elapsedTick}
            isDecayed={decayedLogIds.has(item.id)}
            energyRefill={energyRefill}
            onEdit={() => onEditLog(item.id)}
            onTag={onTagLog ? () => onTagLog(item.id) : undefined}
            compact={compact}
            hideDate
          />
        </>
      );
    },
    [
      behavior,
      compact,
      dayCutoffHour,
      dayLabels,
      decayedLogIds,
      elapsedTick,
      energyRefill,
      lostByGap,
      metadataFields,
      newerLogIds,
      onEditLog,
      onTagLog,
      sections,
      showGaps,
    ],
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: (typeof sections)[number] }) => {
      const sectionIdx = sections.indexOf(section);
      const prevLast = sectionIdx > 0 ? sections[sectionIdx - 1].data.at(-1) : undefined;
      const showDistance =
        showGaps &&
        prevLast != null &&
        section.data.length > 0 &&
        !dayLabels.has(section.data[0].id) &&
        newerLogIds.get(section.data[0].id) === prevLast.id;

      return (
        <View style={[styles.sectionHeader, showDistance && styles.sectionHeaderWithDistance]}>
          {showDistance &&
            (() => {
              const { earlierMs, laterMs } = getLogGapBounds(section.data[0], prevLast!);
              return (
                <LogGap
                  earlierMs={earlierMs}
                  laterMs={laterMs}
                  lostXp={lostByGap.get(section.data[0].id)}
                  style={styles.logGapAbsolute}
                />
              );
            })()}
          <View style={styles.sectionTitleRow}>
            <Text style={styles.sectionHeaderText}>{section.title}</Text>
            {sectionIdx === 0 && (
              <View style={styles.toggles}>
                {(hideRed || decayedLogIds.size > 0) && (
                  <ListToggle
                    label="Hide decayed"
                    accessibilityLabel="Hide decayed logs"
                    checked={hideRed}
                    onPress={() => setHideRed(!hideRed)}
                  />
                )}
                <ListToggle
                  label="Gaps"
                  accessibilityLabel="Show time between logs"
                  checked={showGaps}
                  onPress={() => setShowGaps(!showGaps)}
                />
              </View>
            )}
          </View>
        </View>
      );
    },
    [
      behavior.xpDecay,
      dayCutoffHour,
      dayLabels,
      decayedLogIds,
      hideRed,
      lostByGap,
      newerLogIds,
      sections,
      setHideRed,
      setShowGaps,
      showGaps,
    ],
  );

  const listEmptyComponent = useMemo(
    () => <Text style={styles.empty}>No logs yet.{'\n'}Press Log below to record this behavior.</Text>,
    [],
  );
  const listHeaderComponent = useMemo(
    () => (
      <View style={styles.listHeader}>
        {header}
        <BehaviorTimerRows behaviorId={behavior.id} />
        {energyRefill && logs.length > 0 ? <EnergyRuleCard fullMinutes={energyRefill.fullMinutes} /> : null}
      </View>
    ),
    [behavior.id, energyRefill, header, logs.length],
  );
  const allHiddenNote = <Text style={styles.empty}>Every log here is decayed, so all are hidden.</Text>;
  const contentContainerStyle = useMemo(
    () => [styles.listContent, roomForSprint && styles.listRoomForSprint, logs.length === 0 && styles.emptyContainer],
    [logs.length, roomForSprint],
  );

  return (
    <SectionList
      style={styles.list}
      sections={sections}
      keyExtractor={item => item.id}
      renderItem={renderItem}
      renderSectionHeader={renderSectionHeader}
      ListHeaderComponent={listHeaderComponent}
      ListEmptyComponent={listEmptyComponent}
      ListFooterComponent={allHidden ? allHiddenNote : null}
      contentContainerStyle={contentContainerStyle}
      contentInsetAdjustmentBehavior="automatic"
    />
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 80,
  },
  listRoomForSprint: {
    paddingBottom: 140,
  },
  listHeader: {
    paddingBottom: 4,
  },
  emptyContainer: {
    flexGrow: 1,
  },
  empty: {
    color: Colors.text.faint,
    textAlign: 'center',
    fontSize: 15,
    padding: 32,
    marginVertical: 'auto',
  },
  sectionHeader: {
    marginTop: 12,
    marginBottom: 4,
    marginHorizontal: 16,
    overflow: 'visible',
  },
  sectionHeaderWithDistance: {
    marginTop: 0,
    minHeight: 40,
  },
  logGapAbsolute: {
    position: 'absolute',
    alignSelf: 'center',
    top: 0,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 'auto',
  },
  toggles: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  sectionHeaderText: {
    color: Colors.text.faint,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
});
