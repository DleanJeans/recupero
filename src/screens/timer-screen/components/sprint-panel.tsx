import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BackButton } from '../../../components/back-button';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { Button } from '../../../components/button';
import { ScreenTitle } from '../../../components/screen-title';
import { SidebarMenuButton } from '../../../components/sidebar/sidebar-menu-button';
import { Text } from '../../../components/text';
import { useSprintScores } from '../../../hooks/use-sprint-scores';
import { useIsLandscape, useIsWide, useMeasuredWidth } from '../../../hooks/use-wide-layout';
import type { BehaviorEntry } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { getLogDurationMs } from '../../../utils/log-utils';
import { formatSprintClock } from '../../../utils/sprint-time';
import { formatTime } from '../../../utils/time-utils';
import { getTimerLayout } from '../../../utils/timer-utils';
import { THREE_COLUMN_MIN } from '../../../utils/wide-layout-utils';
import { SprintRing } from './sprint-ring';
import { SprintScoreEntry } from './sprint-score-entry';

interface Props {
  behavior: BehaviorEntry;
  startTimestamp: number;
  /** Set once the time is up or it was stopped early. */
  stopTimestamp: number | undefined;
  limitSec: number;
  onBack: () => void;
  onStopEarly: () => void;
  /** Also cancels during the "Get ready" count. */
  onDiscard: () => void;
  onLog: (count: string) => void;
}

/** The 2-minute timer: get ready, count down, then fill in the score and log it. */
export function SprintPanel({
  behavior,
  startTimestamp,
  stopTimestamp,
  limitSec,
  onBack,
  onStopEarly,
  onDiscard,
  onLog,
}: Props) {
  const [now, setNow] = useState(() => Date.now());
  const done = stopTimestamp != null;
  useEffect(() => {
    if (done) return;
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(interval);
  }, [done]);

  const isWide = useIsWide();
  const landscape = useIsLandscape();
  const [width, onLayout] = useMeasuredWidth();
  const layout = getTimerLayout(isWide, landscape, width || THREE_COLUMN_MIN);
  const twoColumns = layout === 'wide' || layout === 'medium';

  const readySec = done ? 0 : Math.max(0, Math.ceil((startTimestamp - now) / 1000));
  const ready = readySec > 0;
  const elapsedMs = Math.max(0, (stopTimestamp ?? now) - startTimestamp);
  const full = elapsedMs >= limitSec * 1000;
  const { countField, scores } = useSprintScores(behavior);
  const status = done ? 'Done' : ready ? 'Get ready' : 'Running';

  const ring = done ? (
    <SprintRing
      share={1}
      size={twoColumns ? 230 : 190}
      color={full ? Colors.type.desirable : Colors.type.neutral}
      time={formatSprintClock(full ? limitSec : elapsedMs / 1000)}
      caption={full ? "Time's up" : 'Stopped early'}
      highlight
    />
  ) : ready ? (
    <SprintRing
      share={0}
      size={twoColumns ? 230 : 270}
      color={Colors.energy}
      time={String(readySec)}
      caption="Get into position"
    />
  ) : (
    <SprintRing
      share={elapsedMs / (limitSec * 1000)}
      size={twoColumns ? 230 : 270}
      color={Colors.energy}
      time={formatSprintClock(Math.ceil(limitSec - elapsedMs / 1000))}
      caption={`left of ${formatSprintClock(limitSec)}`}
    />
  );

  const stats = !done && !ready && countField && (
    <View style={styles.stats}>
      <View style={styles.stat}>
        <Text style={styles.statLabel}>Beat last</Text>
        <Text style={styles.statValue}>{scores.last ?? '–'}</Text>
      </View>
      <View style={styles.stat}>
        <Text style={styles.statLabel}>Best</Text>
        <Text style={styles.statValue}>{scores.best ?? '–'}</Text>
      </View>
    </View>
  );

  const recent =
    !done && twoColumns && countField
      ? behavior.logs
          .filter(log => log.sprintSec != null && log.metadata?.[countField.key] != null)
          .sort((a, b) => b.timestamp - a.timestamp)
          .slice(0, 3)
      : [];

  const score = done ? (
    <SprintScoreEntry
      key={startTimestamp}
      behavior={behavior}
      startTimestamp={startTimestamp}
      stopTimestamp={stopTimestamp}
      full={full}
      onLog={onLog}
    />
  ) : null;

  return (
    <View
      style={styles.panel}
      onLayout={onLayout}
    >
      <View style={styles.header}>
        <BackButton onPress={onBack} />
        <View
          pointerEvents="none"
          style={styles.headerTitleWrap}
        >
          <ScreenTitle style={styles.headerTitle}>2-min timer</ScreenTitle>
        </View>
        <SidebarMenuButton spot="end" />
      </View>
      <View style={[styles.chip, twoColumns && styles.chipWide]}>
        <BehaviorIcon
          behavior={behavior}
          size={24}
        />
        <Text
          style={styles.name}
          numberOfLines={1}
        >
          {behavior.name}
        </Text>
        <Text style={styles.status}>{status}</Text>
      </View>

      {twoColumns ? (
        <View style={styles.row}>
          <View style={styles.ringCard}>{ring}</View>
          <View style={styles.column}>
            {score}
            {stats}
            {countField &&
              recent.map(log => (
                <View
                  key={log.id}
                  style={styles.recent}
                >
                  <Text
                    style={styles.recentWhen}
                    numberOfLines={1}
                  >
                    {new Date(log.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}{' '}
                    {formatTime(log.timestamp)} · {formatSprintClock(getLogDurationMs(log) / 1000)}
                  </Text>
                  <Text
                    style={styles.recentValue}
                    numberOfLines={1}
                  >
                    {log.metadata?.[countField.key]} {countField.label.toLowerCase()}
                  </Text>
                </View>
              ))}
          </View>
        </View>
      ) : (
        <View style={styles.column}>
          <View style={styles.soloRing}>{ring}</View>
          {score}
          {stats}
        </View>
      )}

      <View style={styles.bottom}>
        {!done && !ready && (
          <Button
            variant="secondary"
            onPress={onStopEarly}
            style={styles.action}
          >
            Stop early
          </Button>
        )}
        <Button
          variant="ghost"
          onPress={onDiscard}
          accessibilityLabel={ready ? 'Cancel' : 'Discard timer'}
        >
          <Text style={styles.discard}>{ready ? 'Cancel' : 'Discard'}</Text>
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flex: 1, gap: 16 },
  header: {
    marginHorizontal: -8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 44,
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
  headerTitle: { textAlign: 'center', paddingHorizontal: 0 },
  chip: {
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
  chipWide: { alignSelf: 'stretch', borderRadius: 16 },
  name: { color: Colors.text.primary, fontSize: 15, fontWeight: '700', flexShrink: 1 },
  status: { color: Colors.type.desirable, fontSize: 12, fontWeight: '700', flexShrink: 0 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  ringCard: {
    width: 300,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.bg.card,
    borderRadius: 16,
    paddingVertical: 20,
  },
  soloRing: { alignItems: 'center' },
  column: { flex: 1, minWidth: 0, alignSelf: 'stretch', gap: 12 },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, alignItems: 'center', backgroundColor: Colors.bg.card, borderRadius: 12, padding: 10 },
  statLabel: { color: Colors.text.muted, fontSize: 13 },
  statValue: { color: Colors.text.primary, fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },
  recent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    padding: 12,
  },
  recentWhen: { color: Colors.text.secondary, fontSize: 14, flexShrink: 1 },
  recentValue: { color: Colors.text.primary, fontSize: 14, fontWeight: '700', flexShrink: 0 },
  bottom: { marginTop: 'auto', gap: 6 },
  action: { minHeight: 52, borderRadius: 14, justifyContent: 'center', paddingVertical: 0 },
  discard: { color: Colors.text.muted, fontSize: 14, fontWeight: '600', textAlign: 'center' },
});
