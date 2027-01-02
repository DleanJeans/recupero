import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useRef } from 'react';
import { type GestureResponderEvent, Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { BehaviorSummary } from '../../../components/behavior-summary';
import type { PlaceLogNoteData } from '../../../components/place-log-note';
import { Text } from '../../../components/text';
import { useOpenBehaviorMenu } from '../../../hooks/use-open-behavior-menu';
import { useBehaviorMenuStore } from '../../../store/behavior-menu-store';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useChecklistSelectionStore } from '../../../store/checklist-selection-store';
import type { BehaviorEntry } from '../../../types/behavior';
import type { RootStackParamList } from '../../../types/navigation';
import { isArchived } from '../../../utils/archive-utils';
import { getBehaviorTypeColor } from '../../../utils/behavior-type-utils';
import { Colors } from '../../../utils/colors';
import { formatCompactDate } from '../../../utils/time-utils';
import { MealBatchSummary } from './meal-batch-summary';
import { MealPortionChips } from './meal-portion-chips';
import { NestedMealBatches } from './nested-meal-batches';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

interface Props {
  behavior: BehaviorEntry;
  showCategory?: boolean;
  /** Date string (YYYY-MM-DD) for the section this card belongs to.
   *  When provided, its target bar and votes are for that date
   *  instead of today. Defaults to today. */
  dateStr?: string;
  motionEnabled?: boolean;
  now?: number;
  /** Place in the sorted list; shown under the icon. */
  sortRank?: number;
  /** Count and last values at the place, while sorted by Most logged here. */
  placeNote?: PlaceLogNoteData;
  /** Open meal batches cooked as this behaviour, shown inside its card (see `nestMealBatches`). */
  batches?: BehaviorEntry[];
  /** Extra card style, e.g. grid cells on wide windows. */
  style?: StyleProp<ViewStyle>;
}

export const BehaviorCard = React.memo(function BehaviorCard({
  behavior,
  showCategory,
  dateStr,
  motionEnabled = true,
  now,
  sortRank,
  placeNote,
  batches,
  style,
}: Props) {
  const navigation = useNavigation<NavProp>();
  const cardRef = useRef<View>(null);
  const openMenu = useOpenBehaviorMenu();
  const menuOpen = useBehaviorMenuStore(state => state.menu?.behaviorId === behavior.id);

  const goToMode = useCallback(
    (initialMode: 'details' | 'log') => {
      navigation.navigate('BehaviorLog', { behaviorId: behavior.id, initialMode });
    },
    [behavior.id, navigation],
  );

  const unarchiveBehavior = useBehaviorStore(state => state.unarchiveBehavior);
  const archived = isArchived(behavior);

  const handlePress = useCallback(
    (e: GestureResponderEvent) => {
      openMenu(cardRef.current, { behaviorId: behavior.id, page: 'quick', hasQuick: true }, e);
    },
    [behavior.id, openMenu],
  );
  // A long press skips to the menu's second page. Archived cards have no first one: a tap opens their details.
  const handleLongPress = useCallback(
    (e?: GestureResponderEvent) => {
      openMenu(cardRef.current, { behaviorId: behavior.id, page: 'more', hasQuick: !archived }, e);
    },
    [archived, behavior.id, openMenu],
  );

  const handleAccessibilityAction = useCallback(
    (event: { nativeEvent: { actionName: string } }) => {
      if (event.nativeEvent.actionName === 'view-details') goToMode('details');
      if (event.nativeEvent.actionName === 'log-behavior') goToMode('log');
      if (event.nativeEvent.actionName === 'longpress') handleLongPress();
    },
    [goToMode, handleLongPress],
  );

  const accentColor = getBehaviorTypeColor(behavior.type);
  const selecting = useChecklistSelectionStore(state => state.active);
  const selectionIndex = useChecklistSelectionStore(state => state.behaviorIds.indexOf(behavior.id));
  const toggleSelection = useChecklistSelectionStore(state => state.toggle);
  const selected = selecting && selectionIndex >= 0;

  return (
    <View
      ref={cardRef}
      collapsable={false}
      style={[styles.card, menuOpen && styles.openCard, selected && styles.selectedCard, style]}
    >
      <View
        pointerEvents="none"
        style={[styles.accent, { backgroundColor: accentColor }]}
      />
      {selecting && (
        <View
          pointerEvents="none"
          style={[styles.selectBox, selected && styles.selectBoxOn]}
        >
          {selected && <Text style={styles.selectNumber}>{selectionIndex + 1}</Text>}
        </View>
      )}
      <View style={styles.column}>
        <Pressable
          style={[styles.content, selecting && styles.selectingContent, archived && styles.archivedContent]}
          onPress={selecting ? () => toggleSelection(behavior.id) : archived ? () => goToMode('details') : handlePress}
          onLongPress={selecting ? () => toggleSelection(behavior.id) : handleLongPress}
          accessibilityRole="button"
          accessibilityLabel={behavior.name}
          accessibilityState={selecting ? { selected } : undefined}
          accessibilityHint={
            archived
              ? 'Opens its details. Long-press for more.'
              : 'Opens a menu to log, edit or view it. Long-press for more.'
          }
          accessibilityActions={[
            { name: 'view-details', label: 'View details' },
            { name: 'log-behavior', label: 'Log behavior' },
            { name: 'longpress', label: 'Edit, archive or delete' },
          ]}
          onAccessibilityAction={handleAccessibilityAction}
        >
          {behavior.batch && !archived ? (
            <MealBatchSummary behavior={behavior} />
          ) : (
            <BehaviorSummary
              behavior={behavior}
              showCategory={showCategory}
              dateStr={dateStr}
              motionEnabled={motionEnabled}
              xpMotionEnabled={false}
              now={now}
              presentation="home-card"
              inlineElapsedWhenNoCooldown
              sortRank={sortRank}
              placeNote={placeNote}
            />
          )}
        </Pressable>
        {behavior.batch && !archived && <MealPortionChips behavior={behavior} />}
        {batches && batches.length > 0 && !archived && !selecting && <NestedMealBatches batches={batches} />}
        {archived && (
          <View style={styles.archivedFooter}>
            <Text style={styles.archivedLabel}>Archived {formatCompactDate(behavior.archivedAt ?? Date.now())}</Text>
            <Pressable
              style={({ pressed }) => [styles.unarchive, pressed && styles.unarchivePressed]}
              onPress={() => unarchiveBehavior(behavior.id)}
              accessibilityRole="button"
              accessibilityLabel={`Unarchive ${behavior.name}`}
            >
              <Text style={styles.unarchiveLabel}>Unarchive</Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bg.card,
    borderColor: Colors.border.default,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 11,
    marginHorizontal: 16,
    overflow: 'hidden',
  },
  openCard: {
    borderColor: Colors.cooldown.yellow,
  },
  accent: {
    position: 'absolute',
    left: 8,
    top: 12,
    bottom: 12,
    width: 4,
    borderRadius: 4,
  },
  selectedCard: {
    borderColor: Colors.cooldown.yellow,
    backgroundColor: '#262113',
  },
  selectBox: {
    position: 'absolute',
    left: 20,
    top: '50%',
    marginTop: -12,
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: Colors.border.light,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectBoxOn: {
    backgroundColor: Colors.cooldown.yellow,
    borderColor: Colors.cooldown.yellow,
  },
  selectNumber: {
    color: Colors.bg.black,
    fontSize: 13,
    fontWeight: '800',
  },
  selectingContent: {
    paddingLeft: 56,
  },
  column: {
    flex: 1,
    minWidth: 0,
  },
  archivedContent: {
    opacity: 0.5,
  },
  archivedFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: -4,
    paddingLeft: 20,
    paddingRight: 14,
    paddingBottom: 12,
  },
  archivedLabel: {
    flex: 1,
    color: Colors.text.faint,
    fontSize: 12,
    fontWeight: '600',
  },
  unarchive: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border.light,
    backgroundColor: Colors.bg.input,
  },
  unarchivePressed: {
    opacity: 0.7,
  },
  unarchiveLabel: {
    color: Colors.text.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  content: {
    flex: 1,
    minWidth: 0,
    paddingTop: 14,
    paddingRight: 14,
    paddingBottom: 14,
    paddingLeft: 20,
  },
});
