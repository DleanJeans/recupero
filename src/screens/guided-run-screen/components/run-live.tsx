import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppUsage } from '../../../../modules/app-usage';
import { AppIcon } from '../../../components/app-icon';
import { Button } from '../../../components/button';
import { ProgressRing } from '../../../components/progress-ring';
import { Text } from '../../../components/text';
import type { GuidedRoutine, GuidedRunState } from '../../../types/guided-routine';
import { Colors } from '../../../utils/colors';
import { formatCountdown, remainingMs } from '../../../utils/guided-routine-utils';

interface Props {
  routine: GuidedRoutine;
  run: GuidedRunState;
  now: number;
  onChanged: () => void;
}

const EXTEND_MINUTES = 5;

export function RunLive({ routine, run, now, onChanged }: Props) {
  const remaining = remainingMs(run, now);
  const hasAlarm = run.targetMs > 0;
  const screenBased = routine.wake?.screenOffOnly ?? false;
  const appPackage = routine.open?.packageName;

  return (
    <View style={styles.wrap}>
      <View style={styles.heading}>
        <AppIcon
          value={routine.emoji}
          size={32}
        />
        <Text style={styles.name}>{routine.name}</Text>
      </View>
      <ProgressRing
        share={hasAlarm ? remaining / run.targetMs : 1}
        size={230}
        thickness={12}
        color={Colors.type.neutral}
      >
        <Text style={styles.time}>{hasAlarm ? formatCountdown(remaining) : 'No alarm'}</Text>
        {hasAlarm && screenBased ? <Text style={styles.sub}>starts at screen off</Text> : null}
      </ProgressRing>
      <View style={styles.buttons}>
        {appPackage ? (
          <Button
            variant="primary"
            onPress={() => AppUsage?.launchApp?.(appPackage)}
          >
            {`Open ${routine.open?.label}`}
          </Button>
        ) : null}
        {hasAlarm ? (
          <Button
            onPress={() => {
              AppUsage?.extendRoutine?.(EXTEND_MINUTES);
              onChanged();
            }}
          >
            {`+${EXTEND_MINUTES} min`}
          </Button>
        ) : null}
        <Button
          onPress={() => {
            AppUsage?.stopRoutine?.();
            // The native side writes the result a moment later
            setTimeout(onChanged, 300);
          }}
        >
          End
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 28 },
  heading: { alignItems: 'center', gap: 4 },
  name: { color: Colors.text.primary, fontSize: 20, fontWeight: '700', textAlign: 'center' },
  time: { color: Colors.text.primary, fontSize: 44, fontWeight: '700', fontVariant: ['tabular-nums'] },
  sub: { color: Colors.text.muted, fontSize: 13 },
  buttons: { alignSelf: 'stretch', gap: 10 },
});
