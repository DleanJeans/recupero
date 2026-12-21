import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type NativeScrollEvent, type NativeSyntheticEvent, SectionList, StyleSheet, View } from 'react-native';
import type { PlaceLogNoteData } from '../../../components/place-log-note';
import { Text } from '../../../components/text';
import { useDetectHerePlace } from '../../../hooks/use-detect-here-place';
import { useIsLandscape, useMeasuredWidth } from '../../../hooks/use-wide-layout';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useCuesStore } from '../../../store/cues-store';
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
import { nestMealBatches } from '../../../utils/meal-batch-utils';
import {
  formatLogValuesShort,
  PLACE_SORT_WINDOW_DAYS,
  type PlaceLogStats,
  resolveSortPlaceId,
  sortBehaviorsByPlace,
} from '../../../utils/place-sort-utils';
import { Label } from '../../../utils/strings';
import { BEHAVIOR_CARD_MIN, chunk, getGridColumns } from '../../../utils/wide-layout-utils';
import { BehaviorCard } from './behavior-card';
import { SectionHeader } from './section-header';
import { SortedSectionHeader } from './sorted-section-header';

const HOUR_MS = 60 * 60 * 1000;
/** Grid on wide windows: outer margin and gap between cards. */
const GRID_SIDE = 16;
const GRID_GAP = 11;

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
  behaviors: allBehaviors,
  starBehaviors = allBehaviors,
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
  // A cooked pot shows inside its dish's card instead of a card of its own.
  const { behaviors, batchesByBaseId } = useMemo(() => nestMealBatches(allBehaviors), [allBehaviors]);
  const archivedSelected = isArchivedCategoryFilterId(selectedCategoryId);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  const sort = useScreenUiStore(s => s.homeBehaviorSort);
  const decayOverride = useScreenUiStore(s => s.homeDecayOverride);
  const sorted = sort !== 'recent';
  const byPlace = sort === 'mostHere';
  const sortPlace = useScreenUiStore(s => s.homeSortPlace);
  const detectedPlaceId = useScreenUiStore(s => s.homeDetectedPlaceId);
  const places = useCuesStore(s => s.places);
  const categories = useBehaviorStore(s => s.categories);
  useDetectHerePlace(byPlace && sortPlace === 'auto');
  const placeId = byPlace
    ? resolveSortPlaceId(
        sortPlace,
        detectedPlaceId,
        places.map(p => p.id),
      )
    : null;
  const placeName = placeId ? places.find(p => p.id === placeId)?.name : undefined;
  // The 90-day window only needs to move hourly, so the minute tick doesn't re-sort and re-render every card.
  const placeClock = Math.floor(now / HOUR_MS) * HOUR_MS;
  const placeSort = useMemo(
    () => (byPlace && placeId ? sortBehaviorsByPlace(behaviors, placeId, placeClock) : undefined),
    [behaviors, byPlace, placeClock, placeId],
  );
  /** Last notes by behaviour id: an unchanged note keeps its object so memoised cards skip re-rendering. */
  const prevNotesRef = useRef(new Map<string, PlaceLogNoteData>());
  const placeNotes = useMemo(() => {
    const notes = new Map<string, PlaceLogNoteData>();
    if (!placeSort) return notes;
    const fieldsByCategory = new Map(categories.map(c => [c.id, c.metadataFields]));
    for (const behavior of placeSort.behaviors) {
      const stats = placeSort.stats.get(behavior.id) as PlaceLogStats;
      const lastValues = formatLogValuesShort(
        behavior.categoryId ? fieldsByCategory.get(behavior.categoryId) : undefined,
        stats.lastLog,
      );
      const prev = prevNotesRef.current.get(behavior.id);
      notes.set(
        behavior.id,
        prev && prev.count === stats.count && prev.lastValues === lastValues
          ? prev
          : { count: stats.count, lastValues },
      );
    }
    prevNotesRef.current = notes;
    return notes;
  }, [categories, placeSort]);

  const landscape = useIsLandscape();
  const [listWidth, onListLayout] = useMeasuredWidth();
  // Landscape lays cards out in a grid of at least two; portrait keeps one column (16px side margins, 11px gaps)
  const columns = getGridColumns(landscape, listWidth - GRID_SIDE * 2, BEHAVIOR_CARD_MIN, GRID_GAP);

  const todayStr = useMemo(() => toDateString(new Date(now), dayCutoffHour), [dayCutoffHour, now]);
  // Only the sorted views move with the minute; Today / Yesterday / This week groups change once a day.
  const sortClock = sort === 'recent' ? todayStr : now;
  // biome-ignore lint/correctness/useExhaustiveDependencies: sortClock stands for now (it is now whenever now is read)
  const sections = useMemo(
    () =>
      byPlace
        ? placeSort && placeSort.behaviors.length > 0
          ? [{ title: getBehaviorSortTitle(sort, decayOverride, placeName), data: placeSort.behaviors }]
          : []
        : sort !== 'recent'
          ? (() => {
              // Decays soonest drops behaviours that cannot decay, so the list can end up empty.
              const data = sortBehaviorsBy(behaviors, sort, decayOverride, now, dayCutoffHour);
              return data.length > 0 ? [{ title: getBehaviorSortTitle(sort, decayOverride), data }] : [];
            })()
          : cooldownSelected || archivedSelected
            ? behaviors.length > 0
              ? [{ title: archivedSelected ? ARCHIVED_FILTER_LABEL : COOLDOWN_FILTER_LABEL, data: behaviors }]
              : []
            : groupBehaviorsByRecency(behaviors, dayCutoffHour),
    [
      archivedSelected,
      behaviors,
      byPlace,
      cooldownSelected,
      dayCutoffHour,
      decayOverride,
      sortClock,
      placeName,
      placeSort,
      sort,
    ],
  );
  const gridSections = useMemo(
    () => (columns > 1 ? sections.map(section => ({ ...section, data: chunk(section.data, columns) })) : null),
    [columns, sections],
  );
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
    if (byPlace && !placeId) {
      return places.length === 0
        ? 'No saved places yet.\nAdd places on the Cues tab to sort by where you log.'
        : "You're not at a saved place.\nPick a place in the sort menu.";
    }
    if (byPlace)
      return `Nothing logged at ${placeName ?? 'this place'} in the last ${PLACE_SORT_WINDOW_DAYS} days.\nLogs made here are tagged with it.`;
    if (sort === 'decaySoon' && behaviors.length > 0)
      return 'Nothing about to decay.\nOnly behaviors with XP and decay on show here.';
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
      sections.length === 0 && styles.emptyContainer,
    ],
    [sections.length, bottomPadding],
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
        placeNote={byPlace ? placeNotes.get(item.id) : undefined}
        batches={batchesByBaseId.get(item.id)}
      />
    ),
    [
      archivedSelected,
      batchesByBaseId,
      byPlace,
      cooldownSelected,
      dateForSection,
      motionEnabled,
      now,
      placeNotes,
      selectedCategoryId,
      sorted,
    ],
  );
  const renderGridRow = useCallback(
    ({ item, index, section }: { item: BehaviorEntry[]; index: number; section: { title: string } }) => (
      <View style={styles.gridRow}>
        {Array.from({ length: columns }, (_, i) => {
          const behavior = item[i];
          if (!behavior)
            return (
              <View
                key={`empty-${i}`}
                style={styles.gridCell}
              />
            );
          return (
            <BehaviorCard
              key={behavior.id}
              style={styles.gridCell}
              behavior={behavior}
              showCategory={selectedCategoryId === null || cooldownSelected || archivedSelected}
              dateStr={sorted ? undefined : dateForSection(section.title)}
              motionEnabled={motionEnabled}
              now={now}
              sortRank={sorted ? index * columns + i + 1 : undefined}
              placeNote={byPlace ? placeNotes.get(behavior.id) : undefined}
              batches={batchesByBaseId.get(behavior.id)}
            />
          );
        })}
      </View>
    ),
    [
      archivedSelected,
      batchesByBaseId,
      byPlace,
      columns,
      cooldownSelected,
      dateForSection,
      motionEnabled,
      now,
      placeNotes,
      selectedCategoryId,
      sorted,
    ],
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

  if (gridSections) {
    return (
      <SectionList
        key={`grid-${columns}`}
        onLayout={onListLayout}
        sections={gridSections}
        keyExtractor={row => row.map(b => b.id).join('|')}
        renderItem={renderGridRow}
        renderSectionHeader={renderSectionHeader}
        ListEmptyComponent={listEmptyComponent}
        contentContainerStyle={contentContainerStyle}
        onScroll={onScroll}
        scrollEventThrottle={32}
      />
    );
  }

  return (
    <SectionList
      key="list"
      onLayout={onListLayout}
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
  gridRow: {
    flexDirection: 'row',
    paddingHorizontal: GRID_SIDE,
    gap: GRID_GAP,
  },
  gridCell: {
    flex: 1,
    flexBasis: 0,
    marginHorizontal: 0,
  },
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
