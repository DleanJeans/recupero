import React, { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import { useGuidedRoutinesStore } from '../../../store/guided-routines-store';
import type { GuidedRoutine } from '../../../types/guided-routine';
import { Colors } from '../../../utils/colors';
import { hasGuard, lastRunLabel, logOn, PLATFORM_LABEL, wakeOn } from '../../../utils/guided-routine-utils';
import { CURRENT_PLATFORM, canRunRoutines, missingRunPermissions, openRunPermission } from '../../../utils/guided-run';
import { PlanRow } from './plan-row';

interface Props {
  routine: GuidedRoutine;
  /** Another routine is running. */
  busy: boolean;
  onStart: () => void;
}

const PERMISSION_TEXT = {
  overlay: 'Allow Display over other apps, for the floating timer and the alarm.',
  accessibility: 'Turn on Accessibility, so it can see the apps to bring you back from.',
};

export function RunStart({ routine, busy, onStart }: Props) {
  const setStepOn = useGuidedRoutinesStore(state => state.setStepOn);
  const [missing, setMissing] = useState(() => missingRunPermissions(routine));

  useEffect(() => {
    setMissing(missingRunPermissions(routine));
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') setMissing(missingRunPermissions(routine));
    });
    return () => subscription.remove();
  }, [routine]);

  const elsewhere = routine.platform && routine.platform !== CURRENT_PLATFORM;
  const { wake, log, guard } = routine;
  const guardText = !guard
    ? ''
    : guard.mode === 'all'
      ? 'No other apps'
      : `No ${[...guard.apps.map(app => app.label), ...guard.sites].join(', ')}`;
  const wakeText = !wake
    ? ''
    : !wakeOn(routine)
      ? 'No alarm tonight'
      : wake.screenOffOnly
        ? `Alarm after ${wake.minutes} min screen off`
        : `Alarm in ${wake.minutes} min`;
  const blocked = elsewhere || !canRunRoutines || busy || missing.length > 0;

  return (
    <View style={styles.wrap}>
      <View style={styles.heading}>
        <AppIcon
          value={routine.emoji}
          size={44}
        />
        <Text style={styles.name}>{routine.name}</Text>
        <Text style={styles.sub}>{lastRunLabel(routine.lastRunAt, Date.now())}</Text>
      </View>

      <Pressable
        style={({ pressed }) => [styles.start, blocked && styles.startOff, pressed && styles.pressed]}
        onPress={onStart}
        disabled={!!blocked}
        accessibilityRole="button"
        accessibilityLabel={`Start ${routine.name}`}
      >
        <Text style={styles.startText}>Start</Text>
      </Pressable>

      {elsewhere && routine.platform ? (
        <Text style={styles.note}>Set up on {PLATFORM_LABEL[routine.platform]}, so it starts only there.</Text>
      ) : !canRunRoutines ? (
        <Text style={styles.note}>Starting works on the latest Android app for now.</Text>
      ) : busy ? (
        <Text style={styles.note}>Another routine is running. End it first.</Text>
      ) : null}

      {!elsewhere &&
        canRunRoutines &&
        missing.map(permission => (
          <View
            key={permission}
            style={styles.permission}
          >
            <Text style={styles.permissionText}>{PERMISSION_TEXT[permission]}</Text>
            <Button
              variant="primary"
              size="sm"
              onPress={() => openRunPermission(permission)}
            >
              Allow
            </Button>
          </View>
        ))}

      <View style={styles.plan}>
        {routine.open ? (
          <PlanRow
            icon="headset"
            color={Colors.type.neutral}
            text={`Opens ${routine.open.label}`}
          />
        ) : null}
        {hasGuard(routine) ? (
          <PlanRow
            icon="shield-checkmark"
            color={Colors.cue.app}
            text={guardText}
          />
        ) : null}
        {wake ? (
          <PlanRow
            icon="alarm"
            color={Colors.cue.mood}
            text={wakeText}
            on={wake.optional ? wake.on : undefined}
            onToggle={wake.optional ? on => setStepOn(routine.id, 'wake', on) : undefined}
          />
        ) : null}
        {log ? (
          <PlanRow
            icon="checkmark-circle"
            color={Colors.type.desirable}
            text={logOn(routine) ? `Logs ${log.name}` : `${log.name} is not logged`}
            on={log.optional ? log.on : undefined}
            onToggle={log.optional ? on => setStepOn(routine.id, 'log', on) : undefined}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 18 },
  heading: { alignItems: 'center', gap: 4 },
  name: { color: Colors.text.primary, fontSize: 24, fontWeight: '700', textAlign: 'center' },
  sub: { color: Colors.text.muted, fontSize: 13, minHeight: 18 },
  start: {
    width: 230,
    height: 230,
    borderRadius: 115,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.type.neutral,
  },
  startOff: { opacity: 0.35 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  startText: { color: Colors.bg.primary, fontSize: 44, fontWeight: '700' },
  note: { color: Colors.text.light, fontSize: 13, textAlign: 'center' },
  permission: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: Colors.bg.input,
  },
  permissionText: { flex: 1, color: Colors.text.secondary, fontSize: 13 },
  plan: { alignSelf: 'stretch', padding: 14, gap: 4, borderRadius: 14, backgroundColor: Colors.bg.input },
});
