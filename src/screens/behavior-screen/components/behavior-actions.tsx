import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button } from '../../../components/button';
import { RestTimerPill } from '../../../components/rest-timer-pill';
import { Text } from '../../../components/text';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useTimerStore } from '../../../store/timer-store';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { prefersTimer } from '../../../utils/log-action-utils';
import { unlockSprintSound } from '../../../utils/sprint-alerts';
import { isTwoMinuteOn } from '../../../utils/sprint-utils';
import { getBehaviorTimers } from '../../../utils/timer-utils';
import { FabButtonRow } from '../../components/fab-button-row';
import { SplitLogButton } from '../../components/split-log-button';
import { BehaviorMoreSheet } from './behavior-more-sheet';
import { SprintStartButton } from './sprint-start-button';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

interface BehaviorActionsProps {
  behaviorId: string;
  onDelete: () => void;
  onEdit: () => void;
  onLog: () => void;
  /** Sits in the side panel on wide windows instead of floating at the bottom. */
  inline?: boolean;
}

/** Bottom row on a behaviour's details view: ⋯ (Edit, Archive, Delete), a split Log / Timer button whose main
 *  main part is the likeliest action (Start timer for usually-timed habits), and Ride it out for undesirable behaviours. */
export function BehaviorActions({ behaviorId, onDelete, onEdit, onLog, inline }: BehaviorActionsProps) {
  const navigation = useNavigation<NavigationProp>();
  const startTimer = useTimerStore(s => s.start);
  // A timer already on the clock for this behavior: open it instead of restarting.
  const hasTimer = useTimerStore(s => getBehaviorTimers(s, s.parked, behaviorId).length > 0);
  const behavior = useBehaviorStore(useCallback(state => state.behaviors.find(b => b.id === behaviorId), [behaviorId]));
  const [menuOpen, setMenuOpen] = useState(false);
  const timerFirst = useMemo(() => (behavior ? prefersTimer(behavior) : false), [behavior]);

  const twoMinute = useBehaviorStore(state => behavior != null && isTwoMinuteOn(behavior, state.categories));

  if (!behavior) return null;
  const sprint = twoMinute && behavior.archivedAt == null;
  const undesirable = behavior.type === 'undesirable';
  // Undesirable behaviours already lead with Ride it out, so their split stays Log | ⏱.
  const timerMain = timerFirst && !undesirable;

  const handleStartTimer = () => {
    if (!hasTimer) startTimer(behaviorId);
    else if (useTimerStore.getState().lockedBehaviorId !== behaviorId) useTimerStore.getState().switchTo(behaviorId);
    navigation.navigate('Timer');
  };
  const handleSprint = () => {
    unlockSprintSound();
    if (hasTimer) return handleStartTimer();
    useTimerStore.getState().startSprint(behaviorId);
    navigation.navigate('Timer');
  };
  const handleRideOut = () => navigation.navigate('RideItOut', { behaviorId });

  return (
    <>
      {/* The rest between sets shows right above the Log button, where the next set is logged. */}
      <RestTimerPill
        style={inline ? styles.restInline : [styles.restFloating, sprint && styles.restAboveSprint]}
        // Another behavior's rest gets its own screen on top; this one's opens the form already here.
        onPress={restingId =>
          restingId === behaviorId
            ? onLog()
            : navigation.push('BehaviorLog', { behaviorId: restingId, initialMode: 'log' })
        }
      />
      <FabButtonRow inline={inline}>
        {sprint && (
          <SprintStartButton
            behavior={behavior}
            hasTimer={hasTimer}
            inline={inline}
            onPress={handleSprint}
          />
        )}
        <Button
          variant="icon"
          style={styles.iconAction}
          onPress={() => setMenuOpen(true)}
          accessibilityLabel="More actions"
        >
          <Ionicons
            name="ellipsis-horizontal"
            size={20}
            color={Colors.text.secondary}
          />
        </Button>
        {timerMain ? (
          <SplitLogButton
            style={styles.split}
            icon="stopwatch-outline"
            onPress={handleStartTimer}
            segmentLabel="Log"
            onSegmentPress={onLog}
            segmentAccessibilityLabel="Log without a timer"
          >
            {hasTimer ? 'Open timer' : 'Start timer'}
          </SplitLogButton>
        ) : (
          <SplitLogButton
            style={styles.split}
            onPress={onLog}
            segmentIcon="stopwatch-outline"
            onSegmentPress={handleStartTimer}
            segmentAccessibilityLabel={hasTimer ? 'Open timer' : 'Start timer'}
          >
            Log
          </SplitLogButton>
        )}
        {undesirable && (
          <Button
            variant="danger"
            style={styles.rideOut}
            onPress={handleRideOut}
            accessibilityLabel="Ride out a craving"
          >
            <Ionicons
              name="flame"
              size={18}
              color={Colors.typeText.undesirable}
            />
            <Text
              style={styles.rideOutLabel}
              numberOfLines={1}
            >
              Ride it out
            </Text>
          </Button>
        )}
      </FabButtonRow>
      {menuOpen && (
        <BehaviorMoreSheet
          behavior={behavior}
          showRideOut={!undesirable}
          onClose={() => setMenuOpen(false)}
          onEdit={onEdit}
          onRideOut={handleRideOut}
          onDelete={onDelete}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  restFloating: { position: 'absolute', left: 0, right: 0, bottom: 76 },
  restAboveSprint: { bottom: 136 },
  restInline: { marginBottom: 10 },
  iconAction: {
    width: 48,
    height: 48,
    padding: 0,
    justifyContent: 'center',
    backgroundColor: Colors.bg.input,
  },
  // Log keeps the leftover space and never shrinks below its label; Ride it out gets its own line below.
  split: {
    flex: 1,
    minWidth: 120,
  },
  // Takes its own full-width line under the ⋯ / Log row so it is never clipped.
  rideOut: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: '100%',
    paddingHorizontal: 14,
    height: 48,
    paddingVertical: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    backgroundColor: Colors.typeBtn.undesirable,
  },
  rideOutLabel: {
    color: Colors.typeText.undesirable,
    fontSize: 15,
    fontWeight: '600',
  },
});
