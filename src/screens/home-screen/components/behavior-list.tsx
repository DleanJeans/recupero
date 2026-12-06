import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { type NativeScrollEvent, type NativeSyntheticEvent, SectionList, StyleSheet } from 'react-native';
import { Text } from '../../../components/text';
import { useScreenUiStore } from '../../../store/screen-ui-store';
import { useSettingsStore } from '../../../store/settings-store';
import type { BehaviorEntry } from '../../../types/behavior';
import type { TaskEntry } from '../../../types/task';
import { ARCHIVED_FILTER_LABEL, isArchivedCategoryFilterId } from '../../../utils/archive-utils';
import { getBehaviorSortTitle, sortBehaviorsBy } from '../../../utils/behavior-sort-utils';
import { groupBehaviorsByRecency } from '../../../utils/behavior-utils';
import { Colors } from '../../../utils/colors';
import { COOLDOWN_FILTER_LABEL, isCooldownCategoryFilterId } from '../../../utils/cooldown-filter';
import { toDateString, yesterday } from '../../../utils/date-utils';
import { Label } from '../../../utils/strings';
import { BehaviorCard } from './behavior-card';
import { SectionHeader } from './section-header';
import { SortedSectionHeader } from './sorted-section-header';

interface BehaviorListProps {
  behaviors: BehaviorEntry[];
  /** Behaviours counted for section stars, before groups are collapsed. Defaults to `behaviors`. */
  starBehaviors?: BehaviorEntry[];
  tasks: TaskEntry[];
  selectedCategoryId: string | null;
  searchQuery?: string;
  motionEnabled?: boolean;
  /** Space kept clear under the last card for the floating Add behavior button and pills. */
  bottomPadding?: number;
  onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
}

export const BehaviorList = React.memo(function BehaviorList({
  behaviors,
  starBehaviors = behaviors,
  tasks,
  selectedCategoryId,
  searchQuery,
  motionEnabled = true,
  bottomPadding,
  onScroll,
}: BehaviorListProps) {
  const dayCutoffHour = useSettingsStore(s => s.dayCutoffHour);
  const [now, setNow] = useState(() => Date.now());
  const cooldownSelected = isCooldownCategoryFilterId(selectedCategoryId);
  const archivedSelected = isArchivedCategoryFilterId(selectedCategoryId);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  const sort = useScreenUiStore(s => s.homeBehaviorSort);
  const decayOverride = useScreenUiStore(s => s.homeDecayOverride);
  const sorted = sort !== 'recent';

  const sections = useMemo(
    () =>
      sort !== 'recent'
        ? behaviors.length > 0
          ? [
              {
                title: getBehaviorSortTitle(sort, decayOverride),
                data: sortBehaviorsBy(behaviors, sort, decayOverride, now, dayCutoffHour),
              },
            ]
          : []
        : cooldownSelected || archivedSelected
          ? behaviors.length > 0
            ? [{ title: archivedSelected ? ARCHIVED_FILTER_LABEL : COOLDOWN_FILTER_LABEL, data: behaviors }]
            : []
          : groupBehaviorsByRecency(behaviors, dayCutoffHour),
    [archivedSelected, behaviors, cooldownSelected, dayCutoffHour, decayOverride, now, sort],
  );
  const todayStr = useMemo(() => toDateString(new Date(now), dayCutoffHour), [dayCutoffHour, now]);
  const yesterdayStr = useMemo(() => toDateString(yesterday(new Date(now), dayCutoffHour)), [dayCutoffHour, now]);
  const dateForSection = useCallback(
    (title: string): string | undefined => {
      if (title === Label.TODAY) return todayStr;
      if (title === Label.YESTERDAY) return yesterdayStr;
      return undefined;
    },
    [todayStr, yesterdayStr],
  );
  const emptyMessage = (() => {
    if (searchQuery) return `No behaviors matching "${searchQuery}".`;
    if (archivedSelected) return 'No archived behaviors.\nLong-press a behavior to archive it.';
    if (cooldownSelected) return 'No cooldown behaviors yet.\nLog a cooldown-enabled behavior to see it here.';
    if (selectedCategoryId !== null) return 'No behaviors in this category.\nTap + to add one.';
    return 'No behaviors yet.\nAdd your first one.';
  })();
  const listEmptyComponent = useMemo(() => <Text style={styles.empty}>{emptyMessage}</Text>, [emptyMessage]);
  const contentContainerStyle = useMemo(
    () => [
      styles.listContent,
      bottomPadding != null && { paddingBottom: Math.max(styles.listContent.paddingBottom, bottomPadding) },
      behaviors.length === 0 && styles.emptyContainer,
    ],
    [behaviors.length, bottomPadding],
  );
  const renderItem = useCallback(
    ({ item, index, section }: { item: BehaviorEntry; index: number; section: { title: string } }) => (
      <BehaviorCard
        behavior={item}
        showCategory={selectedCategoryId === null || cooldownSelected || archivedSelected}
        dateStr={sorted ? undefined : dateForSection(section.title)}
        motionEnabled={motionEnabled}
        now={now}
        sortRank={sorted ? index + 1 : undefined}
      />
    ),
    [archivedSelected, cooldownSelected, dateForSection, motionEnabled, now, selectedCategoryId, sorted],
  );
  const renderSectionHeader = useCallback(
    ({ section }: { section: { title: string } }) =>
      sorted ? (
        <SortedSectionHeader title={section.title} />
      ) : (
        <SectionHeader
          title={section.title}
          behaviors={starBehaviors}
          tasks={tasks}
        />
      ),
    [sorted, starBehaviors, tasks],
  );

  return (
    <SectionList
      sections={sections}
      keyExtractor={item => item.id}
      renderItem={renderItem}
      renderSectionHeader={renderSectionHeader}
      ListEmptyComponent={listEmptyComponent}
      contentContainerStyle={contentContainerStyle}
      contentInsetAdjustmentBehavior="automatic"
      onScroll={onScroll}
      scrollEventThrottle={32}
    />
  );
});

const styles = StyleSheet.create({
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  listContent: {
    paddingBottom: 140,
  },
  empty: {
    color: Colors.text.faint,
    textAlign: 'center',
    fontSize: 15,
    padding: 32,
  },
});
