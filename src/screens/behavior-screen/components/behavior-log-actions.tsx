import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { LogRewardPreview } from '../../../components/log-reward-preview';
import { Text } from '../../../components/text';
import { WakeBonusChip } from '../../../components/wake-bonus-chip';
import { useCtrlHeld } from '../../../hooks/use-ctrl-held';
import { useWebLogShortcuts } from '../../../hooks/use-web-log-shortcuts';
import { useIsLandscape } from '../../../hooks/use-wide-layout';
import { Colors } from '../../../utils/colors';
import { formatBonusXp } from '../../../utils/wake-bonus-utils';
import { getModifierLabel } from '../../../utils/web-shortcut-utils';
import { FabButtonRow } from '../../components/fab-button-row';
import { SplitLogButton } from '../../components/split-log-button';
import { BehaviorSaveLaterButton } from './behavior-save-later-button';
import type { BehaviorLogFormModel } from './use-behavior-log-form';

interface Props {
  form: BehaviorLogFormModel;
}

/** Bottom row of the log form: a split Log (reward inside) | ⏱ button for a new log, or Delete + Save when editing. */
export function BehaviorLogActions({ form }: Props) {
  const {
    behavior,
    editLogId,
    earnedXp,
    earnedBaseXp,
    wakeMultiplier,
    wakeBonusXp,
    rewardTimestamp,
    handleConfirm,
    handleDelete,
    handleSaveForLater,
    handleStartTimer,
    hasTimerRange,
    moneyRewardAmount,
    moneyRewardMultiplier,
    moneyRewardOriginalAmount,
    pending,
    stackedLogs,
  } = form;

  const isWeb = Platform.OS === 'web';
  const landscape = useIsLandscape();
  const wideBar = isWeb && landscape;
  const ctrlHeld = useCtrlHeld();
  const modifier = getModifierLabel(isWeb && typeof navigator !== 'undefined' ? navigator.platform : '');
  useWebLogShortcuts({
    onLog: handleConfirm,
    onSaveLater: editLogId ? undefined : handleSaveForLater,
    disabled: pending,
  });

  const label = editLogId ? 'Save' : stackedLogs.length > 0 ? `Log ${stackedLogs.length + 1}` : 'Log';
  const showTimerSegment = !editLogId && !hasTimerRange && behavior.durationXpEnabled === true;

  const Row = wideBar ? WideRow : FabButtonRow;
  // Wake-up bonus: its own "+n Bonus XP" chip, while the Log button keeps the XP before it
  const showBonus = behavior.xpEnabled === true && wakeMultiplier != null && Math.round(wakeBonusXp) !== 0;
  const bonusChip = showBonus ? (
    <WakeBonusChip
      multiplier={wakeMultiplier}
      label={formatBonusXp(wakeBonusXp)}
      at={rewardTimestamp}
    />
  ) : null;
  const logButton = (
    <SplitLogButton
      style={wideBar || bonusChip ? undefined : styles.logButton}
      shortcut={wideBar ? `${modifier} ↵` : undefined}
      showShortcut={ctrlHeld}
      onPress={handleConfirm}
      disabled={pending}
      accessibilityLabel={label}
      segmentIcon={showTimerSegment ? 'stopwatch-outline' : undefined}
      onSegmentPress={showTimerSegment ? handleStartTimer : undefined}
      segmentAccessibilityLabel="Start a timer instead"
    >
      {pending ? (
        <ActivityIndicator
          size="small"
          color={Colors.bg.black}
        />
      ) : (
        <Text style={styles.label}>{label}</Text>
      )}
      <LogRewardPreview
        variant="inline"
        xp={behavior.xpEnabled ? (showBonus ? earnedBaseXp : earnedXp) : undefined}
        money={moneyRewardAmount}
        moneyOriginal={moneyRewardOriginalAmount}
        moneyMultiplier={moneyRewardMultiplier}
        undesirable={behavior.type === 'undesirable'}
        animate={pending}
      />
    </SplitLogButton>
  );

  return (
    <Row>
      {editLogId && (
        <Button
          variant="icon"
          style={styles.deleteButton}
          onPress={handleDelete}
          disabled={pending}
          accessibilityLabel="Delete log"
        >
          <Ionicons
            name="trash-outline"
            size={20}
            color={Colors.type.undesirable}
          />
        </Button>
      )}
      {!editLogId && wideBar && (
        <BehaviorSaveLaterButton
          onPress={handleSaveForLater}
          disabled={pending}
          shortcut={`${modifier} S`}
          ctrlHeld={ctrlHeld}
        />
      )}
      {!editLogId && !wideBar && (
        <Button
          variant="icon"
          style={styles.deleteButton}
          onPress={handleSaveForLater}
          disabled={pending}
          accessibilityLabel="Save for later"
        >
          <Ionicons
            name="bookmark-outline"
            size={20}
            color={Colors.text.primary}
          />
        </Button>
      )}
      {wideBar && bonusChip}
      {!wideBar && bonusChip ? (
        <View style={styles.logColumn}>
          <View style={styles.bonusRow}>{bonusChip}</View>
          {logButton}
        </View>
      ) : (
        logButton
      )}
    </Row>
  );
}

/** Web landscape: buttons keep their own width in a cluster at the bottom right instead of spanning the window. */
function WideRow({ children }: { children: React.ReactNode }) {
  return <View style={styles.wideRow}>{children}</View>;
}

const styles = StyleSheet.create({
  wideRow: {
    position: 'absolute',
    right: 20,
    bottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logButton: {
    flex: 1,
  },
  label: {
    color: Colors.bg.black,
    fontSize: 16,
    fontWeight: '600',
  },
  logColumn: { flex: 1, gap: 8 },
  bonusRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  deleteButton: {
    width: 48,
    height: 48,
    padding: 0,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: Colors.bg.input,
  },
});
