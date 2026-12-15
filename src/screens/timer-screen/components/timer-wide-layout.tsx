import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import type { BehaviorEntry, Category } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import type { TimerLayout } from '../../../utils/timer-utils';
import { TimerDayStrip } from './timer-day-strip';
import { TimerOtherTimers } from './timer-other-timers';
import { TimerSessionList } from './timer-session-list';

export interface TimerWideActionsProps {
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

interface TimerWideLayoutProps extends TimerWideActionsProps {
  layout: Exclude<TimerLayout, 'phone'>;
  behavior: BehaviorEntry;
  category: Category | undefined;
  status: string;
  /** The level ring, already sized for the layout. */
  ring: React.ReactNode;
  /** The XP / money pill for the segment on the clock. */
  reward: React.ReactNode;
  /** Sub-behavior chips (renders nothing without subs). */
  subChips: React.ReactNode;
  /** The level card. */
  level: React.ReactNode;
  startTimestamp: number | undefined;
  elapsedMs: number;
}

/**
 * Running timer on wide windows: a header bar with the behaviour and its buttons, then the ring beside cards for
 * today's strip, level, other timers and sessions. Three columns when wide, ring + one column when medium, one column
 * when narrow.
 */
export function TimerWideLayout({
  layout,
  behavior,
  category,
  status,
  ring,
  reward,
  subChips,
  level,
  startTimestamp,
  elapsedMs,
  ...actions
}: TimerWideLayoutProps) {
  const compact = layout !== 'wide';
  const strip = (
    <View style={styles.card}>
      <TimerDayStrip
        behavior={behavior}
        currentStart={startTimestamp}
        currentElapsedMs={elapsedMs}
      />
    </View>
  );
  const levelCard = <View style={styles.card}>{level}</View>;
  const others = <TimerOtherTimers style={styles.card} />;
  const sessions = (
    <TimerSessionList
      behavior={behavior}
      currentStart={startTimestamp}
      currentElapsedMs={elapsedMs}
      isRunning={actions.isRunning}
      heading="Sessions"
      style={styles.card}
    />
  );

  return (
    <View style={styles.container}>
      <View style={[styles.card, styles.headerBar, layout === 'narrow' && styles.headerBarNarrow]}>
        <View style={styles.identity}>
          <BehaviorIcon
            behavior={behavior}
            size={28}
          />
          <View style={styles.identityText}>
            <View style={styles.nameRow}>
              <Text
                style={styles.name}
                numberOfLines={1}
              >
                {behavior.name}
              </Text>
              <Text style={styles.status}>{status}</Text>
            </View>
            {category && (
              <View style={styles.categoryRow}>
                <AppIcon
                  value={category.emoji}
                  size={11}
                />
                <Text
                  style={styles.categoryLabel}
                  numberOfLines={1}
                >
                  {category.name}
                </Text>
              </View>
            )}
          </View>
          {reward}
        </View>
        <TimerWideActions
          {...actions}
          iconOnly={compact}
          fullWidth={layout === 'narrow'}
        />
      </View>
      {subChips}

      {layout === 'wide' ? (
        <View style={styles.row}>
          <View style={[styles.card, styles.ringCard, styles.ringCardWide]}>{ring}</View>
          <View style={styles.column}>
            {strip}
            <View style={styles.pairRow}>
              <View style={styles.pairItem}>{levelCard}</View>
              <View style={styles.pairItem}>{others}</View>
            </View>
            {sessions}
          </View>
        </View>
      ) : layout === 'medium' ? (
        <View style={styles.row}>
          <View style={[styles.card, styles.ringCard]}>{ring}</View>
          <View style={styles.column}>
            {strip}
            {levelCard}
            {others}
            {sessions}
          </View>
        </View>
      ) : (
        <View style={styles.column}>
          <View style={[styles.card, styles.ringCard]}>{ring}</View>
          {strip}
          {levelCard}
          {sessions}
          {others}
        </View>
      )}
    </View>
  );
}

interface TimerWideActionsComponentProps extends TimerWideActionsProps {
  /** Restart and Discard as icon buttons, to keep the header bar on one row. */
  iconOnly: boolean;
  /** The buttons fill their own row (narrow windows). */
  fullWidth: boolean;
}

/** Pure: the header bar's buttons for each timer state (ready, running, paused, stopped). */
function TimerWideActions({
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
  iconOnly,
  fullWidth,
}: TimerWideActionsComponentProps) {
  const main = fullWidth ? styles.mainFlex : styles.mainFixed;
  const restart = (
    <SmallAction
      icon="refresh"
      label="Restart"
      iconOnly={iconOnly}
      onPress={onStart}
    />
  );
  const discard = (
    <SmallAction
      icon="close"
      label="Discard"
      iconOnly={iconOnly}
      danger
      onPress={onDiscard}
    />
  );

  let buttons: React.ReactNode;
  if (isPaused) {
    // Every segment so far is already logged, so Done just closes the timer.
    buttons = (
      <>
        <Button
          variant="secondary"
          onPress={onDone}
          style={[styles.mainButton, main]}
        >
          Done
        </Button>
        <Button
          variant="primary"
          onPress={onResume}
          style={[styles.mainButton, main]}
        >
          Resume
        </Button>
      </>
    );
  } else if (hasStopped) {
    buttons = (
      <>
        {restart}
        {discard}
        <Button
          variant="secondary"
          onPress={onResume}
          style={[styles.mainButton, main]}
        >
          Resume
        </Button>
        <Button
          variant="primary"
          onPress={onStop}
          style={[styles.mainButton, main]}
        >
          Log
        </Button>
      </>
    );
  } else if (!hasStarted) {
    buttons = (
      <Button
        variant="primary"
        onPress={onStart}
        style={[styles.mainButton, main]}
      >
        Start
      </Button>
    );
  } else {
    buttons = (
      <>
        {restart}
        {discard}
        <Button
          variant="secondary"
          onPress={onPause}
          disabled={!isRunning}
          style={[styles.mainButton, main]}
        >
          Pause
        </Button>
        <Button
          variant="primary"
          onPress={onStop}
          style={[styles.mainButton, main, !fullWidth && styles.stopFixed]}
        >
          Stop
        </Button>
      </>
    );
  }
  return <View style={[styles.actions, fullWidth && styles.actionsFull]}>{buttons}</View>;
}

interface SmallActionProps {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  iconOnly: boolean;
  danger?: boolean;
  onPress: () => void;
}

/** Pure: Restart / Discard as a small grey button, with or without its label. */
function SmallAction({ icon, label, iconOnly, danger, onPress }: SmallActionProps) {
  const color = danger ? Colors.type.undesirable : Colors.text.secondary;
  return (
    <Button
      variant="secondary"
      onPress={onPress}
      accessibilityLabel={`${label} timer`}
      style={[styles.smallButton, iconOnly && styles.smallButtonIcon]}
    >
      <View style={styles.smallInner}>
        <Ionicons
          name={icon}
          size={16}
          color={color}
        />
        {!iconOnly && (
          <Text
            style={[styles.smallLabel, { color }]}
            numberOfLines={1}
          >
            {label}
          </Text>
        )}
      </View>
    </Button>
  );
}

const styles = StyleSheet.create({
  container: { gap: 14 },
  card: { backgroundColor: Colors.bg.card, borderRadius: 16, padding: 16 },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 12,
  },
  headerBarNarrow: { flexDirection: 'column', alignItems: 'stretch', gap: 12 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 },
  identityText: { flexShrink: 1, minWidth: 0, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { color: Colors.text.primary, fontSize: 17, fontWeight: '700', flexShrink: 1 },
  status: { color: Colors.type.desirable, fontSize: 13, fontWeight: '700', flexShrink: 0 },
  categoryRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  categoryLabel: { color: Colors.text.faint, fontSize: 12, fontWeight: '600', flexShrink: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  actionsFull: { alignSelf: 'stretch' },
  mainButton: { minHeight: 44, borderRadius: 12, justifyContent: 'center', paddingVertical: 0 },
  mainFixed: { minWidth: 110 },
  stopFixed: { minWidth: 150 },
  mainFlex: { flex: 1 },
  smallButton: { minHeight: 38, borderRadius: 11, justifyContent: 'center', paddingVertical: 0, paddingHorizontal: 12 },
  smallButtonIcon: { width: 40, paddingHorizontal: 0, alignItems: 'center' },
  smallInner: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  smallLabel: { fontSize: 14, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  column: { flex: 1, minWidth: 0, gap: 14 },
  pairRow: { flexDirection: 'row', alignItems: 'stretch', gap: 14 },
  pairItem: { flex: 1, minWidth: 0 },
  ringCard: { alignItems: 'center', justifyContent: 'center', paddingVertical: 24 },
  ringCardWide: { width: 400, alignSelf: 'stretch' },
});
