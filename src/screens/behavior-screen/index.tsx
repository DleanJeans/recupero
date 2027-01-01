import type { RouteProp } from '@react-navigation/native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, BackHandler, LayoutAnimation, ScrollView, StyleSheet, View } from 'react-native';
import { BackButton } from '../../components/back-button';
import { BehaviorGroupChips } from '../../components/behavior-group-chips';
import { PendingLogsStrip } from '../../components/pending-logs-strip';
import { SafeAreaView } from '../../components/safe-area-view';
import { Text } from '../../components/text';
import { useDiscardGuard } from '../../hooks/use-discard-guard';
import { useIsLandscape, useIsWide, useMeasuredWidth } from '../../hooks/use-wide-layout';
import { useBehaviorStore } from '../../store/behavior-store';
import type { RootStackParamList } from '../../types/navigation';
import { isArchived } from '../../utils/archive-utils';
import { Colors } from '../../utils/colors';
import { confirmDiscard } from '../../utils/discard-guard-utils';
import { findSub, getSubView } from '../../utils/sub-behavior-utils';
import { DETAILS_SIDE_PANE_WIDTH } from '../../utils/wide-layout-utils';
import { BehaviorHeader } from '../components/behavior-header';
import { BehaviorScreenLayout } from '../components/behavior-screen-layout';
import { ArchivedBanner } from './components/archived-banner';
import { BatchIngredientsCard } from './components/batch-ingredients-card';
import { BehaviorActions } from './components/behavior-actions';
import { BehaviorLogList } from './components/behavior-log-list';
import { BehaviorLogScreen } from './components/behavior-log-screen';
import { DeadlockSyncCard } from './components/deadlock-sync-card';
import { SprintStats } from './components/sprint-stats';
import { SubFilterChips } from './components/sub-filter-chips';
import { SubTagSheet } from './components/sub-tag-sheet';

type ScreenMode = 'details' | 'log';

export function BehaviorScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'BehaviorLog'>>();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {
    behaviorId,
    initialMode,
    initialNotes,
    initialTaskId,
    initialCues,
    checklistItem,
    batchPortion,
    logId,
    pendingLogId,
    initialSubId,
    timerStartTimestamp,
    timerEndTimestamp,
  } = route.params;

  const behavior = useBehaviorStore(useCallback(state => state.behaviors.find(b => b.id === behaviorId), [behaviorId]));

  const [mode, setMode] = useState<ScreenMode>(logId ? 'log' : (initialMode ?? 'details'));
  const [editLogId, setEditLogId] = useState<string | undefined>(logId);
  const [formKey, setFormKey] = useState(0);
  /** The open log form holds something that isn't saved. */
  const [logDirty, setLogDirty] = useState(false);
  /** Sub-behavior the details view is narrowed to (undefined = All). */
  const [subFilter, setSubFilter] = useState<string>();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const [detailsWidth, onDetailsLayout] = useMeasuredWidth();
  const twoPane = landscape;
  const [tagLogId, setTagLogId] = useState<string>();
  const shownBehavior = useMemo(
    () => (behavior && findSub(behavior, subFilter) ? getSubView(behavior, subFilter as string) : behavior),
    [behavior, subFilter],
  );
  const tagLog = tagLogId ? behavior?.logs.find(log => log.id === tagLogId) : undefined;

  const isEditing = editLogId != null;
  const titleOverride = mode === 'log' && isEditing && behavior ? `Edit log: ${behavior.name}` : undefined;
  const removeBehavior = useBehaviorStore(s => s.removeBehavior);

  const animate = (next: ScreenMode) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setMode(next);
  };

  /** Open the log form for a new entry. */
  const handleOpenLog = useCallback(() => {
    setEditLogId(undefined);
    setFormKey(k => k + 1);
    animate('log');
  }, []);

  /** Ingredient logs of a meal batch have nothing to edit: open the batch's own screen instead. */
  const openBatchOf = useCallback(
    (logId: string) => {
      const batchBehaviorId = behavior?.logs.find(log => log.id === logId)?.batchBehaviorId;
      if (!batchBehaviorId) return false;
      navigation.replace('BehaviorLog', { behaviorId: batchBehaviorId, initialMode: 'details' });
      return true;
    },
    [behavior, navigation],
  );

  useEffect(() => {
    if (logId) openBatchOf(logId);
    // Only on first open from a deep link such as the needs sheet.
  }, []);

  /** Open the log form pre-filled for editing an existing entry. */
  const handleEditLog = useCallback(
    (logId: string) => {
      if (openBatchOf(logId)) return;
      setEditLogId(logId);
      setFormKey(k => k + 1);
      animate('log');
    },
    [openBatchOf],
  );

  /** From the log form to the details list, asking first if that would lose something. */
  const closeLogForm = useCallback(() => {
    if (logDirty) confirmDiscard(() => animate('details'));
    else animate('details');
  }, [logDirty]);

  // Back while editing a log returns to the details list instead of leaving the behavior, whichever way you go back.
  const leave = useDiscardGuard(
    mode === 'log' && logDirty,
    mode === 'log' && isEditing ? () => animate('details') : undefined,
  );

  const handleBack = useCallback(() => {
    // When editing an existing log, always go back to the details list so
    // the user can see the log in context. When creating a new log, fall
    // back to the entry point.
    if (mode === 'log' && (isEditing || initialMode === 'details')) closeLogForm();
    else navigation.goBack();
  }, [mode, isEditing, initialMode, closeLogForm, navigation]);

  useFocusEffect(
    useCallback(() => {
      if (mode !== 'log' || !isEditing) return undefined;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        closeLogForm();
        return true;
      });
      return () => sub.remove();
    }, [mode, isEditing, closeLogForm]),
  );

  const handleSaved = useCallback(() => {
    if (isEditing || initialMode === 'details') {
      animate('details');
    } else {
      leave();
      navigation.goBack();
    }
  }, [initialMode, isEditing, leave, navigation]);

  /** Switch to another member of the group (e.g. another flavour). A new log keeps its date, time, notes and cues. */
  const handleSelectGroupMember = useCallback(
    (memberId: string) => navigation.setParams({ behaviorId: memberId }),
    [navigation],
  );

  const handleDeleteBehavior = useCallback(() => {
    if (!behavior) return;

    Alert.alert('Remove Behavior', `Remove "${behavior.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          removeBehavior(behavior.id);
          navigation.goBack();
        },
      },
    ]);
  }, [behavior, navigation, removeBehavior]);

  if (!behavior) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: Colors.bg.primary }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 8 }}>
          <BackButton />
          <Text style={styles.title}>Behavior Not Found</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <BehaviorScreenLayout
      behavior={mode === 'details' && shownBehavior ? shownBehavior : behavior}
      titleOverride={titleOverride}
      onBack={handleBack}
      onOpenDetails={mode === 'log' && !isEditing ? closeLogForm : undefined}
      hideStats={mode === 'log' && isEditing}
      statsScroll={mode === 'details'}
    >
      {!isEditing && mode === 'log' && (
        <BehaviorGroupChips
          behavior={behavior}
          onSelect={handleSelectGroupMember}
        />
      )}
      {mode === 'details' ? (
        <View
          style={styles.detailsBody}
          onLayout={onDetailsLayout}
        >
          {twoPane ? (
            // Wide windows: stats, group, subs and actions in a side panel; the logs fill the rest as one-line rows.
            <View style={styles.panes}>
              <ScrollView
                style={styles.sidePane}
                contentContainerStyle={styles.sidePaneContent}
              >
                <BehaviorHeader
                  part="stats"
                  behavior={shownBehavior ?? behavior}
                />
                <SprintStats behavior={shownBehavior ?? behavior} />
                <BehaviorGroupChips
                  behavior={behavior}
                  onSelect={handleSelectGroupMember}
                />
                {isArchived(behavior) && <ArchivedBanner behaviorId={behavior.id} />}
                {behavior.batch && <BatchIngredientsCard behavior={behavior} />}
                <DeadlockSyncCard behaviorId={behavior.id} />
                <PendingLogsStrip behaviorId={behavior.id} />
                <SubFilterChips
                  behavior={behavior}
                  value={findSub(behavior, subFilter) ? subFilter : undefined}
                  onChange={setSubFilter}
                  vertical
                />
                <BehaviorActions
                  behaviorId={behavior.id}
                  onDelete={handleDeleteBehavior}
                  onEdit={() => navigation.navigate('BehaviorForm', { behaviorId: behavior.id })}
                  onLog={handleOpenLog}
                  inline
                />
              </ScrollView>
              <View style={styles.logsPane}>
                <BehaviorLogList
                  behavior={shownBehavior ?? behavior}
                  onEditLog={handleEditLog}
                  onTagLog={setTagLogId}
                  compact
                />
              </View>
            </View>
          ) : (
            <BehaviorLogList
              behavior={shownBehavior ?? behavior}
              onEditLog={handleEditLog}
              onTagLog={setTagLogId}
              header={
                <>
                  <BehaviorHeader
                    part="stats"
                    behavior={shownBehavior ?? behavior}
                  />
                  <SprintStats behavior={shownBehavior ?? behavior} />
                  <BehaviorGroupChips
                    behavior={behavior}
                    onSelect={handleSelectGroupMember}
                  />
                  {isArchived(behavior) && <ArchivedBanner behaviorId={behavior.id} />}
                  {behavior.batch && <BatchIngredientsCard behavior={behavior} />}
                  <DeadlockSyncCard behaviorId={behavior.id} />
                  <PendingLogsStrip behaviorId={behavior.id} />
                  <SubFilterChips
                    behavior={behavior}
                    value={findSub(behavior, subFilter) ? subFilter : undefined}
                    onChange={setSubFilter}
                  />
                </>
              }
            />
          )}
          {tagLog && (
            <SubTagSheet
              behavior={behavior}
              log={tagLog}
              onClose={() => setTagLogId(undefined)}
            />
          )}
          {!twoPane && (
            <BehaviorActions
              behaviorId={behavior.id}
              onDelete={handleDeleteBehavior}
              onEdit={() => navigation.navigate('BehaviorForm', { behaviorId: behavior.id })}
              onLog={handleOpenLog}
            />
          )}
        </View>
      ) : (
        <BehaviorLogScreen
          key={formKey}
          behaviorId={behaviorId}
          behavior={behavior}
          editLogId={editLogId}
          pendingLogId={pendingLogId}
          initialNotes={initialNotes}
          initialTaskId={initialTaskId}
          initialCues={initialCues}
          checklistItem={checklistItem}
          batchPortion={batchPortion}
          initialSubId={initialSubId}
          timerStartTimestamp={timerStartTimestamp}
          timerEndTimestamp={timerEndTimestamp}
          onSaved={handleSaved}
          onDirtyChange={setLogDirty}
        />
      )}
    </BehaviorScreenLayout>
  );
}

const styles = StyleSheet.create({
  detailsBody: {
    flex: 1,
  },
  panes: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
  },
  sidePane: {
    flex: 2,
    flexBasis: 0,
    minWidth: 0,
    maxWidth: DETAILS_SIDE_PANE_WIDTH,
  },
  sidePaneContent: {
    gap: 12,
    paddingBottom: 24,
  },
  logsPane: {
    flex: 3,
    flexBasis: 0,
    minWidth: 0,
  },
  title: {
    color: Colors.text.primary,
    fontSize: 20,
    fontWeight: '700',
    marginLeft: 4,
  },
});
