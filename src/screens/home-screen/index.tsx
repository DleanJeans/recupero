import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BehaviorActionSheet } from '../../components/behavior-action-sheet';
import { FoldAway } from '../../components/fold-away';
import { SafeAreaView } from '../../components/safe-area-view';
import { Text } from '../../components/text';
import { useAfterInteractionsFlag } from '../../hooks/use-after-interactions-flag';
import { useBackGuard } from '../../hooks/use-back-guard';
import { useDeferredCategorySelection } from '../../hooks/use-deferred-category-selection';
import { useFabCollapse } from '../../hooks/use-fab-collapse';
import { useNavLayout } from '../../hooks/use-nav-layout';
import { useBehaviorStore } from '../../store/behavior-store';
import { useChecklistSelectionStore } from '../../store/checklist-selection-store';
import { useScreenUiStore } from '../../store/screen-ui-store';
import { useSettingsStore } from '../../store/settings-store';
import type { RootStackParamList } from '../../types/navigation';
import { getActiveBehaviors, getArchivedBehaviors, isArchivedCategoryFilterId } from '../../utils/archive-utils';
import { capitalizeFirst, collapseBehaviorGroups, matchesBehaviorOrGroupName } from '../../utils/behavior-group-utils';
import { Colors } from '../../utils/colors';
import { shouldShowCookBatchButton } from '../../utils/cook-batch-utils';
import { getCooldownBehaviors, isCooldownCategoryFilterId } from '../../utils/cooldown-filter';
import { AddBehaviorFab } from './components/add-behavior-fab';
import { BehaviorList } from './components/behavior-list';
import { CategoriesFilter } from './components/categories-filter';
import { CategoryXPBar } from './components/category-xp-bar';
import { ChecklistSelectionBar } from './components/checklist-selection-bar';
import { ChecklistStrip } from './components/checklist-strip';
import { DockingPills } from './components/docking-pills';
import { HeaderAddButton } from './components/header-add-button';
import { HeaderSearchField } from './components/header-search-field';
import { HomeHeader } from './components/home-header';
import { HomeSearchBar } from './components/home-search-bar';
import { HomeTimeline } from './components/home-timeline';
import { PlaceVisitAskCards } from './components/place-visit-ask-cards';
import { SavedLogFabs } from './components/saved-log-fabs';
import { SearchFab } from './components/search-fab';
import { SearchToggleButton } from './components/search-toggle-button';
import { UpNextCard } from './components/up-next-card';

export function HomeScreen() {
  useBackGuard();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const behaviors = useBehaviorStore(s => s.behaviors);
  const categories = useBehaviorStore(s => s.categories);
  const tasks = useBehaviorStore(s => s.tasks);
  const groupEmojis = useBehaviorStore(s => s.groupEmojis);
  const hidePrivate = useSettingsStore(s => s.hidePrivate);
  const cookBatchCategoryIds = useSettingsStore(s => s.cookBatchCategoryIds);
  const groupBehaviors = useSettingsStore(s => s.groupRoutinesBehaviors);
  const homeSelectedCategoryId = useScreenUiStore(s => s.homeSelectedCategoryId);
  const setHomeSelectedCategoryId = useScreenUiStore(s => s.setHomeSelectedCategoryId);
  const homeTab = useScreenUiStore(s => s.homeTab);
  const selecting = useChecklistSelectionStore(s => s.active);
  const navLayout = useNavLayout();
  // Wide windows move Search and Add behavior from the bottom into the header
  const wide = navLayout !== 'phone';
  const searchField = navLayout === 'sidebar';
  const [bottomBarHeight, setBottomBarHeight] = useState(0);
  const { collapsed: fabCollapsed, onScroll: onListScroll } = useFabCollapse();
  const {
    selectedCategoryId,
    listCategoryId,
    renderedSummaryCategoryId,
    categoryListPending,
    selectCategory,
    resetCategorySelection,
  } = useDeferredCategorySelection(homeSelectedCategoryId);
  const [isSearching, setIsSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [cooldownSortTick, setCooldownSortTick] = useState(0);
  const cooldownSelected = isCooldownCategoryFilterId(selectedCategoryId);
  const listCooldownSelected = isCooldownCategoryFilterId(listCategoryId);
  const archivedSelected = isArchivedCategoryFilterId(selectedCategoryId);
  const listArchivedSelected = isArchivedCategoryFilterId(listCategoryId);
  const handleSelectCategory = useCallback(
    (id: string | null) => {
      selectCategory(id);
      setHomeSelectedCategoryId(id);
    },
    [selectCategory, setHomeSelectedCategoryId],
  );

  // Reset selection if the selected category no longer exists
  useEffect(() => {
    if (
      selectedCategoryId !== null &&
      !cooldownSelected &&
      !archivedSelected &&
      !categories.some(c => c.id === selectedCategoryId)
    ) {
      setHomeSelectedCategoryId(null);
      resetCategorySelection();
    }
  }, [
    archivedSelected,
    categories,
    cooldownSelected,
    resetCategorySelection,
    selectedCategoryId,
    setHomeSelectedCategoryId,
  ]);

  useEffect(() => {
    if (!cooldownSelected) return;
    const interval = setInterval(() => setCooldownSortTick(t => t + 1), 60_000);
    return () => clearInterval(interval);
  }, [cooldownSelected]);

  const filteredBehaviors = useMemo(() => {
    let result = listArchivedSelected ? getArchivedBehaviors(behaviors) : getActiveBehaviors(behaviors);
    if (hidePrivate) result = result.filter(b => !b.private);
    if (listArchivedSelected) {
      // Already narrowed to archived behaviours above.
    } else if (listCooldownSelected) {
      result = getCooldownBehaviors(result);
    } else if (listCategoryId !== null) {
      result = result.filter(b => b.categoryId === listCategoryId);
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(b => matchesBehaviorOrGroupName(b, q));
    }
    return result;
  }, [
    behaviors,
    listArchivedSelected,
    listCooldownSelected,
    cooldownSortTick,
    listCategoryId,
    hidePrivate,
    searchQuery,
  ]);

  /** Grouped behaviours (e.g. Omachi flavours) show as one card named after the group. Archived stays per behaviour. */
  const listedBehaviors = useMemo(
    () =>
      listArchivedSelected || !groupBehaviors
        ? filteredBehaviors
        : collapseBehaviorGroups(filteredBehaviors, groupEmojis),
    [filteredBehaviors, groupBehaviors, groupEmojis, listArchivedSelected],
  );

  const addBehaviorDefaultCategoryId =
    cooldownSelected || archivedSelected ? undefined : (selectedCategoryId ?? undefined);
  const showCookBatch = shouldShowCookBatchButton(selectedCategoryId, categories, cookBatchCategoryIds);
  const motionEnabled = useAfterInteractionsFlag([behaviors, isSearching, searchQuery]);

  const closeSearch = () => {
    setSearchQuery('');
    setIsSearching(false);
  };
  const openAddBehavior = () =>
    navigation.navigate('BehaviorForm', {
      defaultCategoryId: addBehaviorDefaultCategoryId,
      defaultName:
        isSearching && searchQuery.trim() && listedBehaviors.length === 0 ? capitalizeFirst(searchQuery) : undefined,
    });
  const headerSearch = searchField ? (
    <HeaderSearchField
      value={searchQuery}
      onChangeText={text => {
        setSearchQuery(text);
        setIsSearching(text.length > 0);
      }}
      onClear={closeSearch}
    />
  ) : undefined;
  const headerActions = wide ? (
    <>
      {!searchField && (
        <SearchToggleButton
          active={isSearching}
          onPress={() => (isSearching ? closeSearch() : setIsSearching(true))}
        />
      )}
      <HeaderAddButton
        label={searchField ? 'Add behavior' : 'Add'}
        onPress={openAddBehavior}
      />
    </>
  ) : undefined;
  const homeHeader = (
    <HomeHeader
      search={headerSearch}
      actions={headerActions}
    />
  );

  if (homeTab === 'timeline' && !selecting) {
    return (
      <SafeAreaView
        style={styles.container}
        edges={['top', 'left', 'right']}
      >
        <HomeHeader />
        <HomeTimeline />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right', 'bottom']}
    >
      {selecting ? <ChecklistSelectionBar /> : homeHeader}

      {!selecting && !isSearching && !archivedSelected && (
        <FoldAway folded={fabCollapsed}>
          <PlaceVisitAskCards />
          <UpNextCard />
          <ChecklistStrip />
        </FoldAway>
      )}

      {selecting || searchField ? null : isSearching ? (
        <HomeSearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          onClose={closeSearch}
        />
      ) : null}

      <CategoriesFilter
        selectedCategoryId={selectedCategoryId}
        onSelectCategory={handleSelectCategory}
      />

      {isSearching || selecting
        ? null
        : !archivedSelected && (
            <CategoryXPBar
              selectedCategoryId={renderedSummaryCategoryId}
              motionEnabled={motionEnabled}
            />
          )}

      {categoryListPending ? (
        <View style={styles.listLoading}>
          <ActivityIndicator
            color={Colors.text.faint}
            size="small"
          />
          <Text style={styles.listLoadingText}>Loading</Text>
        </View>
      ) : (
        <BehaviorList
          behaviors={listedBehaviors}
          tasks={tasks}
          selectedCategoryId={listCategoryId}
          searchQuery={isSearching ? searchQuery : undefined}
          motionEnabled={motionEnabled}
          bottomPadding={bottomBarHeight + 24}
          onScroll={onListScroll}
        />
      )}

      <BehaviorActionSheet showSelect />

      <View
        style={[styles.bottomBar, { bottom: insets.bottom }]}
        pointerEvents="box-none"
        onLayout={e => setBottomBarHeight(e.nativeEvent.layout.height)}
      >
        <DockingPills
          barHeight={bottomBarHeight}
          bottomPadding={BOTTOM_BAR_PADDING}
          docked={fabCollapsed}
          onTimerPress={() => navigation.navigate('Timer')}
          onRestPress={behaviorId => navigation.navigate('BehaviorLog', { behaviorId, initialMode: 'log' })}
        />
        {!selecting && !wide && (
          <SearchFab
            active={isSearching}
            onPress={() => (isSearching ? closeSearch() : setIsSearching(true))}
          />
        )}
        {!selecting && <SavedLogFabs collapsed={fabCollapsed} />}
        {!selecting && showCookBatch && (
          <AddBehaviorFab
            secondary
            label="Cook a meal"
            mciIcon="chef-hat"
            iconSize={23}
            collapsed={fabCollapsed}
            onPress={() => navigation.navigate('MealBatchForm')}
          />
        )}
        {!selecting && !wide && (
          <AddBehaviorFab
            collapsed={fabCollapsed}
            onPress={openAddBehavior}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const BOTTOM_BAR_PADDING = 12;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg.primary,
  },
  bottomBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    paddingBottom: BOTTOM_BAR_PADDING,
    gap: 8,
  },
  listLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingBottom: 100,
  },
  listLoadingText: {
    color: Colors.text.faint,
    fontSize: 13,
    fontWeight: '600',
  },
});
