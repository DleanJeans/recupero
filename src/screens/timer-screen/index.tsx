import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { BackButton } from '../../components/back-button';
import { MoneyBalance } from '../../components/money-balance';
import { SafeAreaView } from '../../components/safe-area-view';
import { ScreenSettingsButton } from '../../components/screen-settings/screen-settings-button';
import { ScreenTitle } from '../../components/screen-title';
import { SidebarMenuButton } from '../../components/sidebar/sidebar-menu-button';
import { wideContentStyle } from '../../components/wide-container';
import { DEFAULT_ROUTE } from '../../data/sidebar-screens';
import { useIsLandscape, useIsWide, useMeasuredWidth } from '../../hooks/use-wide-layout';
import { useBehaviorStore } from '../../store/behavior-store';
import { useScreenUiStore } from '../../store/screen-ui-store';
import { useSettingsStore } from '../../store/settings-store';
import { useTimerStore } from '../../store/timer-store';
import type { RootStackParamList } from '../../types/navigation';
import { isArchived } from '../../utils/archive-utils';
import { Colors } from '../../utils/colors';
import { isDrivingBehavior } from '../../utils/drive-estimate-utils';
import { buildTimerLogMetadata } from '../../utils/metadata-link-utils';
import { buildSprintLogMetadata } from '../../utils/sprint-utils';
import { resolveTimerSubId, shouldLogTimerSegment } from '../../utils/timer-utils';
import { getGridColumns, WIDE_CONTENT_MAX } from '../../utils/wide-layout-utils';
import { SprintPanel } from './components/sprint-panel';
import { TimerOtherTimers } from './components/timer-other-timers';
import { TimerOverlayHidden } from './components/timer-overlay-hidden';
import { TimerPicker } from './components/timer-picker';
import { TimerRunningPanel } from './components/timer-running-panel';

export function TimerScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const behaviors = useBehaviorStore(state => state.behaviors);
  const hidePrivate = useSettingsStore(state => state.hidePrivate);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const lockedBehaviorId = useTimerStore(state => state.lockedBehaviorId);
  const initialNotes = useTimerStore(state => state.initialNotes);
  const taskId = useTimerStore(state => state.taskId);
  const timerSubId = useTimerStore(state => state.subId);
  const startTimestamp = useTimerStore(state => state.startTimestamp);
  const stopTimestamp = useTimerStore(state => state.stopTimestamp);
  const pendingLogBehaviorLogCount = useTimerStore(state => state.pendingLogBehaviorLogCount);
  const pausedAt = useTimerStore(state => state.pausedAt);
  const limitSec = useTimerStore(state => state.limitSec);
  const setLockedBehavior = useTimerStore(state => state.setLockedBehavior);
  const setStart = useTimerStore(state => state.setStart);
  const moveStart = useTimerStore(state => state.moveStart);
  const setStop = useTimerStore(state => state.setStop);
  const markLogPending = useTimerStore(state => state.markLogPending);
  const clearPendingLog = useTimerStore(state => state.clearPendingLog);
  const pauseTimer = useTimerStore(state => state.pause);
  const resumeTimer = useTimerStore(state => state.resume);
  const setTimerSub = useTimerStore(state => state.setSub);
  const resetTimer = useTimerStore(state => state.reset);
  const parked = useTimerStore(state => state.parked);
  const pruneParked = useTimerStore(state => state.pruneParked);
  const [behaviorQuery, setBehaviorQuery] = useState('');
  const [selectedBehaviorId, setSelectedBehaviorId] = useState<string | undefined>();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const [contentWidth, onContentLayout] = useMeasuredWidth();
  // Wide windows: the picker shows behaviours as a grid of tiles instead of one long list.
  const pickerColumns = getGridColumns(landscape, contentWidth - 32, PICKER_TILE_MIN, 10, 4);

  // Timer has no tab, so leaving goes back to wherever the user came from. The timer keeps running.
  const leave = useCallback(() => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate(DEFAULT_ROUTE);
  }, [navigation]);

  const availableBehaviors = useMemo(() => {
    const timerBehaviors = behaviors.filter(behavior => behavior.durationXpEnabled === true && !isArchived(behavior));
    const visibleBehaviors = hidePrivate ? timerBehaviors.filter(behavior => !behavior.private) : timerBehaviors;
    // Behaviors that already have a timer open in the background can't be started again.
    const parkedIds = new Set(parked.map(session => session.lockedBehaviorId));
    return visibleBehaviors
      .filter(behavior => !parkedIds.has(behavior.id))
      .sort((a, b) => {
        const timestampDiff = (b.lastTimestamp ?? -Infinity) - (a.lastTimestamp ?? -Infinity);
        return timestampDiff || a.name.localeCompare(b.name);
      });
  }, [behaviors, hidePrivate, parked]);
  const behaviorById = useMemo(() => new Map(behaviors.map(behavior => [behavior.id, behavior])), [behaviors]);
  const lockedBehavior = lockedBehaviorId ? behaviorById.get(lockedBehaviorId) : undefined;
  const isRunning = startTimestamp != null && stopTimestamp == null;
  const isPaused = pausedAt != null && startTimestamp == null;

  // If the persisted timer references a behavior that no longer exists
  // (e.g. user deleted it while the app was closed), drop the stale state
  // so we render the picker instead of a dead session.
  useEffect(() => {
    if (lockedBehaviorId != null && behaviorById.get(lockedBehaviorId) == null) {
      resetTimer();
    }
  }, [behaviorById, lockedBehaviorId, resetTimer]);

  useEffect(() => {
    pruneParked(new Set(behaviors.map(behavior => behavior.id)));
  }, [behaviors, pruneParked]);

  /** A task ticked while this timer ran is marked done once its time is logged (or the timer is closed). Logging alone never completes it. */
  const finishPendingTask = useCallback(
    (
      logs: ReadonlyArray<{ id: string; timestamp: number; endTimestamp?: number }> | undefined,
      start: number | undefined,
    ) => {
      const { pendingTaskFinish, setPendingTaskFinish } = useScreenUiStore.getState();
      const pending = pendingTaskFinish?.taskId === taskId ? pendingTaskFinish : undefined;
      // A drive to a task's place is remembered on the task; the task itself is done on arrival, not when logged.
      const driveLog = logs && lockedBehavior && isDrivingBehavior(lockedBehavior) ? logs[logs.length - 1] : undefined;
      if (taskId && driveLog?.endTimestamp != null) {
        useBehaviorStore
          .getState()
          .updateTask(taskId, { drive: { start: driveLog.timestamp, end: driveLog.endTimestamp } });
        if (!pending) return;
      }
      // Only a task the user ticked during the timer is finished; a plain timer log just adds time to the task.
      const log = logs ? (logs.find(item => item.timestamp === start) ?? logs[logs.length - 1]) : undefined;
      if (taskId && log) useBehaviorStore.getState().addTaskTimeLog(taskId, log.id);
      const date = pending?.date;
      if (!taskId || !date) return;
      useBehaviorStore.getState().completeTaskWithLog(taskId, date, log?.id, Date.now());
      if (pending) setPendingTaskFinish(null);
    },
    [taskId, lockedBehavior],
  );

  // When the screen regains focus after the user was on the log form, check
  // whether the pending session was actually saved by comparing the locked
  // behavior's current log count against the snapshot taken at Stop time.
  // If a log was added, the save succeeded and the timer should reset (back
  // to the picker, no Stop button). If not, the user just backed out — the
  // stopped timer stays so they can hit Relog/Log again.
  useFocusEffect(
    useCallback(() => {
      if (pendingLogBehaviorLogCount == null || lockedBehaviorId == null) return;
      const locked = useBehaviorStore.getState().behaviors.find(b => b.id === lockedBehaviorId);
      if (locked && locked.logs.length > pendingLogBehaviorLogCount) {
        finishPendingTask(locked.logs, useTimerStore.getState().startTimestamp);
        resetTimer();
        leave();
      } else {
        clearPendingLog();
      }
    }, [pendingLogBehaviorLogCount, lockedBehaviorId, resetTimer, clearPendingLog, leave, finishPendingTask]),
  );

  const handleContinue = () => {
    if (!selectedBehaviorId) return;
    setLockedBehavior(selectedBehaviorId);
    setStart(Date.now());
  };

  /** Saves a segment as its own log with the behaviour's default metadata, like a one-tap log. */
  const logSegment = (segmentStart: number, segmentEnd: number) => {
    if (!lockedBehaviorId || !shouldLogTimerSegment(segmentStart, segmentEnd)) return;
    const { behaviors: latestBehaviors, categories, logBehavior } = useBehaviorStore.getState();
    const behavior = latestBehaviors.find(candidate => candidate.id === lockedBehaviorId);
    if (!behavior) return;
    const logId = logBehavior(
      behavior.id,
      segmentStart,
      buildTimerLogMetadata(behavior, categories, initialNotes, taskId),
      segmentEnd,
    );
    const segmentSubId = resolveTimerSubId(behavior, timerSubId);
    if (segmentSubId) useBehaviorStore.getState().setLogSub(behavior.id, logId, segmentSubId);
    if (taskId) useBehaviorStore.getState().addTaskTimeLog(taskId, logId);
  };

  // Pause logs the segment so far; Resume starts a new segment, so paused time is never counted.
  const handlePause = () => {
    if (startTimestamp == null || stopTimestamp != null) return;
    const pausedTimestamp = Date.now();
    logSegment(startTimestamp, pausedTimestamp);
    pauseTimer(pausedTimestamp);
  };

  /** Logs the 2-minute timer with its score. Only one that ran the whole time counts for best and last. */
  const handleLogSprint = (count: string) => {
    if (!lockedBehaviorId || startTimestamp == null || stopTimestamp == null || limitSec == null) return;
    const { behaviors: latestBehaviors, categories, logBehavior } = useBehaviorStore.getState();
    const behavior = latestBehaviors.find(candidate => candidate.id === lockedBehaviorId);
    if (!behavior) return;
    const logId = logBehavior(
      behavior.id,
      startTimestamp,
      buildSprintLogMetadata(behavior, categories, count, initialNotes, taskId),
      stopTimestamp,
    );
    const store = useBehaviorStore.getState();
    if (stopTimestamp - startTimestamp >= limitSec * 1000) store.setLogSprintSec(behavior.id, logId, limitSec);
    const subId = resolveTimerSubId(behavior, timerSubId);
    if (subId) store.setLogSub(behavior.id, logId, subId);
    finishPendingTask([{ id: logId, timestamp: startTimestamp, endTimestamp: stopTimestamp }], startTimestamp);
    resetTimer();
    leave();
  };

  const handleDone = () => {
    finishPendingTask(undefined, undefined);
    resetTimer();
    setSelectedBehaviorId(undefined);
    setBehaviorQuery('');
    leave();
  };

  const handleDiscard = () => {
    Alert.alert('Discard timer?', 'The time on the clock will not be logged.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          useScreenUiStore.getState().setPendingTaskFinish(null);
          resetTimer();
          setSelectedBehaviorId(undefined);
          setBehaviorQuery('');
          leave();
        },
      },
    ]);
  };

  const handleStart = () => {
    const startedAt = Date.now();
    setStart(startedAt);
  };

  const handleResume = () => {
    // Backed out of the log form after Stop: save that segment as is, then keep going from now.
    if (startTimestamp != null && stopTimestamp != null) logSegment(startTimestamp, stopTimestamp);
    const resumedAt = Date.now();
    resumeTimer(resumedAt);
  };

  /** Picks the sub the time is for. Time already on the clock goes to the old sub and a new segment starts for the new one. */
  const handleSwitchSub = (subId: string) => {
    if (!lockedBehavior || subId === resolveTimerSubId(lockedBehavior, timerSubId)) return;
    const switchedAt = Date.now();
    if (startTimestamp != null && stopTimestamp == null && shouldLogTimerSegment(startTimestamp, switchedAt)) {
      logSegment(startTimestamp, switchedAt);
      setStart(switchedAt);
    }
    setTimerSub(subId);
  };

  const handleChangeStart = (timestamp: number) => {
    moveStart(timestamp);
  };

  const handleStop = () => {
    if (!lockedBehavior || startTimestamp == null) return;
    // If we already have a stop timestamp, the user is re-opening the log
    // form after coming back from it (an accidental back-out). Keep the
    // original end timestamp so the same session is logged.
    const stoppedAt = stopTimestamp ?? Date.now();
    if (stopTimestamp == null) {
      setStop(stoppedAt);
      markLogPending(lockedBehavior.logs.length);
    }
    navigation.navigate('BehaviorLog', {
      behaviorId: lockedBehavior.id,
      initialMode: 'log',
      initialNotes,
      initialTaskId: taskId,
      initialSubId: lockedBehavior ? resolveTimerSubId(lockedBehavior, timerSubId) : undefined,
      timerStartTimestamp: startTimestamp,
      timerEndTimestamp: stoppedAt,
    });
  };

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'bottom', 'left', 'right']}
    >
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.content, wideContentStyle(wide, WIDE_CONTENT_MAX, landscape)]}
        keyboardShouldPersistTaps="handled"
        onLayout={onContentLayout}
      >
        {lockedBehavior && limitSec != null && startTimestamp != null ? (
          <SprintPanel
            behavior={lockedBehavior}
            startTimestamp={startTimestamp}
            stopTimestamp={stopTimestamp}
            limitSec={limitSec}
            onBack={leave}
            onStopEarly={() => setStop(Date.now())}
            onDiscard={() => {
              // Nothing to lose yet during "Get ready"
              if (stopTimestamp == null && Date.now() < startTimestamp) {
                resetTimer();
                leave();
              } else handleDiscard();
            }}
            onLog={handleLogSprint}
          />
        ) : lockedBehavior ? (
          <TimerRunningPanel
            behavior={lockedBehavior}
            isRunning={isRunning}
            hasStarted={startTimestamp != null}
            hasStopped={stopTimestamp != null}
            isPaused={isPaused}
            startTimestamp={startTimestamp}
            stopTimestamp={stopTimestamp}
            dayCutoffHour={dayCutoffHour}
            onBack={leave}
            onDiscard={handleDiscard}
            onStart={handleStart}
            onStop={handleStop}
            onPause={handlePause}
            onResume={handleResume}
            onDone={handleDone}
            onChangeStart={handleChangeStart}
            onSwitchSub={handleSwitchSub}
          />
        ) : (
          <>
            <View style={styles.header}>
              <BackButton onPress={leave} />
              <View
                pointerEvents="none"
                style={styles.headerTitleWrap}
              >
                <ScreenTitle style={styles.headerTitle}>Timer</ScreenTitle>
              </View>
              <View style={styles.headerEnd}>
                <MoneyBalance />
                <ScreenSettingsButton id="timer" />
                <SidebarMenuButton spot="end" />
              </View>
            </View>
            <TimerOverlayHidden />

            <TimerPicker
              behaviors={availableBehaviors}
              behaviorQuery={behaviorQuery}
              selectedBehaviorId={selectedBehaviorId}
              columns={pickerColumns}
              onBehaviorQueryChange={setBehaviorQuery}
              onBehaviorSelect={setSelectedBehaviorId}
              onContinue={handleContinue}
              onAddNewTimedBehavior={() =>
                navigation.navigate('BehaviorForm', {
                  defaultXpEnabled: true,
                  defaultDurationXpEnabled: true,
                })
              }
            />
          </>
        )}
        {/* The 2-min timer keeps its screen to itself unless others are already running */}
        {!(lockedBehavior && (wide || (limitSec != null && parked.length === 0))) && <TimerOtherTimers />}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Narrowest picker tile on wide windows. */
const PICKER_TILE_MIN = 220;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg.primary,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 32,
    gap: 16,
  },
  header: {
    // Lines the button up with the other main screens
    marginHorizontal: -8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 44,
    position: 'relative',
  },
  headerEnd: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerTitle: {
    textAlign: 'center',
    paddingHorizontal: 0,
  },
  headerTitleWrap: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
