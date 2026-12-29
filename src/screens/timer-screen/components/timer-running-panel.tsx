import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BackButton } from '../../../components/back-button';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { Button } from '../../../components/button';
import { LogRewardPreview } from '../../../components/log-reward-preview';
import { MoneyBalance } from '../../../components/money-balance';
import { ScreenSettingsButton } from '../../../components/screen-settings/screen-settings-button';
import { ScreenTitle } from '../../../components/screen-title';
import { SidebarMenuButton } from '../../../components/sidebar/sidebar-menu-button';
import { Text } from '../../../components/text';
import { useIsLandscape, useIsWide, useMeasuredWidth } from '../../../hooks/use-wide-layout';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useSettingsStore } from '../../../store/settings-store';
import type { BehaviorEntry, Category } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { iconText } from '../../../utils/icon-utils';
import { getMoneyRewardForLog, getStarMoneyMultiplierForLog } from '../../../utils/money-utils';
import { getTimerLayout, getTimerLevelProgress } from '../../../utils/timer-utils';
import { THREE_COLUMN_MIN } from '../../../utils/wide-layout-utils';
import { getEffectiveXp, getTimerXp } from '../../../utils/xp-utils';
import { TimerLevelCard } from './timer-level-card';
import { TimerLevelRing } from './timer-level-ring';
import { TimerOverlayHidden } from './timer-overlay-hidden';
import { TimerSessionList } from './timer-session-list';
import { TimerSubChips } from './timer-sub-chips';
import { TimerWideLayout } from './timer-wide-layout';

interface TimerRunningPanelProps {
  behavior: BehaviorEntry;
  isRunning: boolean;
  hasStarted: boolean;
  hasStopped: boolean;
  isPaused: boolean;
  startTimestamp: number | undefined;
  stopTimestamp: number | undefined;
  dayCutoffHour: number;
  onBack: () => void;
  onDiscard: () => void;
  onStart: () => void;
  onStop: () => void;
  onPause: () => void;
  onResume: () => void;
  onDone: () => void;
  onChangeStart: (timestamp: number) => void;
  onSwitchSub: (subId: string) => void;
}

export function TimerRunningPanel({
  behavior,
  isRunning,
  hasStarted,
  hasStopped,
  isPaused,
  startTimestamp,
  stopTimestamp,
  dayCutoffHour,
  onBack,
  onDiscard,
  onStart,
  onStop,
  onPause,
  onResume,
  onDone,
  onChangeStart,
  onSwitchSub,
}: TimerRunningPanelProps) {
  // The clock ticks here, not in the Timer screen, so each second redraws only this panel.
  const [now, setNow] = useState(() => Date.now());
  // A start, stop or moved start shows at once, not on the next tick
  // biome-ignore lint/correctness/useExhaustiveDependencies: the timestamps re-read the clock
  useEffect(() => {
    setNow(Date.now());
    if (!isRunning) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [isRunning, startTimestamp, stopTimestamp]);
  const elapsedMs = startTimestamp == null ? 0 : Math.max(0, (stopTimestamp ?? now) - startTimestamp);
  // XP already logged moves only with decay, so it is read once a minute (and on a new log), not every second.
  const minute = Math.floor(now / 60_000);
  // biome-ignore lint/correctness/useExhaustiveDependencies: minute re-reads the clock
  const loggedXp = useMemo(
    () => getEffectiveXp(behavior, Date.now(), dayCutoffHour),
    [behavior, dayCutoffHour, minute],
  );
  const category = useBehaviorStore(state =>
    behavior.categoryId ? state.categories.find(item => item.id === behavior.categoryId) : undefined,
  );
  const moneyRewardsEnabled = useSettingsStore(state => state.moneyRewardsEnabled);
  const rewardLog =
    startTimestamp == null
      ? undefined
      : {
          id: 'timer-preview',
          timestamp: startTimestamp,
          endTimestamp: startTimestamp + elapsedMs,
        };
  const rewardXp = isRunning && behavior.xpEnabled ? getTimerXp(elapsedMs, behavior, startTimestamp) : undefined;
  const rewardMoneyOriginal =
    moneyRewardsEnabled && isRunning && rewardLog && behavior.moneyReward != null && behavior.type !== 'neutral'
      ? getMoneyRewardForLog(rewardLog, behavior.moneyReward, true) * (behavior.type === 'undesirable' ? -1 : 1)
      : undefined;
  const rewardMoneyMultiplier =
    rewardLog == null || rewardMoneyOriginal == null
      ? undefined
      : getStarMoneyMultiplierForLog(behavior, rewardLog, dayCutoffHour);
  const rewardMoney =
    rewardMoneyOriginal == null || rewardMoneyMultiplier == null
      ? undefined
      : rewardMoneyOriginal * rewardMoneyMultiplier;
  // Logged segments are already in the behaviour's XP; only the one on the clock is added on top.
  const levelProgress = getTimerLevelProgress(
    loggedXp,
    hasStarted ? getTimerXp(elapsedMs, behavior, startTimestamp) : 0,
  );

  const isWide = useIsWide();
  const landscape = useIsLandscape();
  const [measuredWidth, onLayout] = useMeasuredWidth();
  // Until the panel is measured, assume the widest layout (the common case on a desktop window).
  const layout = getTimerLayout(isWide, landscape, measuredWidth || THREE_COLUMN_MIN);
  const status = isRunning ? 'Running' : isPaused ? 'Paused' : hasStopped ? 'Stopped' : 'Ready';
  const reward =
    rewardXp != null || rewardMoney != null ? (
      <LogRewardPreview
        xp={rewardXp}
        money={rewardMoney}
        moneyOriginal={rewardMoneyOriginal}
        moneyMultiplier={rewardMoneyMultiplier}
        undesirable={behavior.type === 'undesirable'}
        variant="pill"
      />
    ) : null;
  const header = (
    <View style={styles.header}>
      <BackButton onPress={onBack} />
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
  );

  if (layout !== 'phone') {
    return (
      <View
        style={styles.panel}
        onLayout={onLayout}
      >
        {header}
        <TimerOverlayHidden />
        <TimerWideLayout
          layout={layout}
          behavior={behavior}
          category={category}
          status={status}
          ring={
            <TimerLevelRing
              progress={levelProgress}
              elapsedMs={elapsedMs}
              startTimestamp={startTimestamp}
              paused={isPaused}
              onChangeStart={onChangeStart}
              size={layout === 'medium' ? 260 : 330}
            />
          }
          reward={reward}
          subChips={
            <TimerSubChips
              behavior={behavior}
              onSwitchSub={onSwitchSub}
            />
          }
          level={
            <TimerLevelCard
              progress={levelProgress}
              totalXp={loggedXp + (hasStarted ? getTimerXp(elapsedMs, behavior, startTimestamp) : 0)}
            />
          }
          startTimestamp={startTimestamp}
          elapsedMs={elapsedMs}
          hasStarted={hasStarted}
          hasStopped={hasStopped}
          isRunning={isRunning}
          isPaused={isPaused}
          onStart={onStart}
          onStop={onStop}
          onPause={onPause}
          onResume={onResume}
          onDone={onDone}
          onDiscard={onDiscard}
        />
      </View>
    );
  }

  return (
    <View
      style={styles.panel}
      onLayout={onLayout}
    >
      {header}
      <TimerOverlayHidden />
      <TimerBehaviorChip
        behavior={behavior}
        category={category}
        status={status}
      />
      <TimerSubChips
        behavior={behavior}
        onSwitchSub={onSwitchSub}
      />

      <View style={styles.hero}>
        <TimerLevelRing
          progress={levelProgress}
          elapsedMs={elapsedMs}
          startTimestamp={startTimestamp}
          paused={isPaused}
          onChangeStart={onChangeStart}
        />

        {reward}

        <TimerActions
          hasStarted={hasStarted}
          hasStopped={hasStopped}
          isRunning={isRunning}
          isPaused={isPaused}
          onStart={onStart}
          onStop={onStop}
          onPause={onPause}
          onResume={onResume}
          onDone={onDone}
          onDiscard={onDiscard}
        />

        <TimerSessionList
          behavior={behavior}
          currentStart={startTimestamp}
          currentElapsedMs={elapsedMs}
          isRunning={isRunning}
        />
      </View>
    </View>
  );
}

interface TimerBehaviorChipProps {
  behavior: BehaviorEntry;
  category: Category | undefined;
  status: string;
}

const TimerBehaviorChip = React.memo(function TimerBehaviorChip({
  behavior,
  category,
  status,
}: TimerBehaviorChipProps) {
  return (
    <View style={styles.behaviorChip}>
      <BehaviorIcon
        behavior={behavior}
        size={24}
      />
      <View style={styles.behaviorChipText}>
        {category && (
          <Text style={styles.categoryLabel}>
            {iconText(category.emoji)} {category.name}
          </Text>
        )}
        <View style={styles.behaviorNameRow}>
          <Text
            style={styles.behaviorName}
            numberOfLines={1}
          >
            {behavior.name}
          </Text>
          <Text style={styles.behaviorStatus}>{status}</Text>
        </View>
      </View>
    </View>
  );
});

interface TimerActionsProps {
  hasStarted: boolean;
  hasStopped: boolean;
  isRunning: boolean;
  isPaused: boolean;
  onStart: () => void;
  onStop: () => void;
  onPause: () => void;
  onResume: () => void;
  onDone: () => void;
  onDiscard: () => void;
}

function TimerActions({
  hasStarted,
  hasStopped,
  isRunning,
  isPaused,
  onStart,
  onStop,
  onPause,
  onResume,
  onDone,
  onDiscard,
}: TimerActionsProps) {
  if (isPaused) {
    // Every segment so far is already logged, so Done just closes the timer.
    return (
      <View style={styles.actions}>
        <View style={styles.secondaryActions}>
          <Button
            variant="secondary"
            onPress={onDone}
            style={styles.secondaryAction}
          >
            Done
          </Button>
          <Button
            variant="primary"
            onPress={onResume}
            style={styles.wideAction}
          >
            Resume
          </Button>
        </View>
      </View>
    );
  }

  if (hasStopped) {
    return (
      <View style={styles.actions}>
        <Button
          variant="primary"
          onPress={onStop}
          style={styles.primaryAction}
        >
          Log
        </Button>
        <View style={styles.secondaryActions}>
          <Button
            variant="secondary"
            onPress={onResume}
            style={styles.secondaryAction}
          >
            Resume
          </Button>
          <Button
            variant="secondary"
            onPress={onStart}
            style={styles.secondaryAction}
          >
            Restart
          </Button>
        </View>
        <DiscardButton onPress={onDiscard} />
      </View>
    );
  }

  if (!hasStarted) {
    return (
      <View style={styles.actions}>
        <Button
          variant="primary"
          onPress={onStart}
          style={styles.primaryAction}
        >
          Start
        </Button>
      </View>
    );
  }

  return (
    <View style={styles.actions}>
      <View style={styles.secondaryActions}>
        <Button
          variant="secondary"
          onPress={onPause}
          disabled={!isRunning}
          style={styles.secondaryAction}
        >
          Pause
        </Button>
        <Button
          variant="primary"
          onPress={onStop}
          style={styles.wideAction}
        >
          Stop
        </Button>
      </View>
      <View style={styles.ghostActions}>
        <Button
          variant="ghost"
          onPress={onStart}
          accessibilityLabel="Restart timer"
        >
          <Text style={styles.restartText}>Restart</Text>
        </Button>
        <DiscardButton onPress={onDiscard} />
      </View>
    </View>
  );
}

/** Pure: red text button that discards the segment on the clock. */
function DiscardButton({ onPress }: { onPress: () => void }) {
  return (
    <Button
      variant="ghost"
      onPress={onPress}
      accessibilityLabel="Discard timer"
    >
      <Text style={styles.discardText}>Discard</Text>
    </Button>
  );
}

const styles = StyleSheet.create({
  discardText: {
    color: Colors.type.undesirable,
    fontSize: 14,
    fontWeight: '600',
  },
  panel: {
    flex: 1,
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
  behaviorChip: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: '100%',
    backgroundColor: Colors.bg.card,
    borderWidth: 1,
    borderColor: Colors.border.default,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  behaviorChipText: {
    flexShrink: 1,
    gap: 1,
  },
  categoryLabel: {
    color: Colors.text.faint,
    fontSize: 10,
    fontWeight: '600',
  },
  behaviorNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  behaviorName: {
    color: Colors.text.primary,
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
  behaviorStatus: {
    color: Colors.type.desirable,
    fontSize: 12,
    fontWeight: '700',
  },
  hero: {
    flex: 1,
    alignItems: 'center',
    gap: 18,
    paddingTop: 4,
  },
  actions: {
    alignSelf: 'stretch',
    gap: 11,
  },
  ghostActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -4,
  },
  restartText: {
    color: Colors.text.muted,
    fontSize: 14,
    fontWeight: '600',
  },
  wideAction: {
    flex: 2,
    minHeight: 56,
    borderRadius: 15,
    justifyContent: 'center',
    paddingVertical: 0,
  },
  primaryAction: {
    minHeight: 56,
    borderRadius: 15,
    justifyContent: 'center',
    paddingVertical: 0,
    width: '100%',
  },
  secondaryActions: {
    flexDirection: 'row',
    gap: 11,
  },
  secondaryAction: {
    flex: 1,
    minHeight: 54,
    borderRadius: 15,
    justifyContent: 'center',
    paddingVertical: 0,
  },
});
