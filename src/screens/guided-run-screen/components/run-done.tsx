import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import type { GuidedRoutine, GuidedRunResult } from '../../../types/guided-routine';
import { Colors } from '../../../utils/colors';
import { logOn, runLogSpan, runSummaryText } from '../../../utils/guided-routine-utils';

interface Props {
  routine: GuidedRoutine;
  result: GuidedRunResult;
  logged: boolean;
  onAgain: () => void;
  onClose: () => void;
}

export function RunDone({ routine, result, logged, onAgain, onClose }: Props) {
  const span = runLogSpan(routine, result);
  const minutes = span ? Math.round((span.end - span.start) / 60_000) : 0;
  return (
    <View style={styles.wrap}>
      <View style={styles.heading}>
        <AppIcon
          value={routine.emoji}
          size={44}
        />
        <Text style={styles.name}>{`${routine.name} ${result.outcome === 'done' ? 'done' : 'ended'}`}</Text>
        <Text style={styles.sub}>{runSummaryText(result, logged, logOn(routine))}</Text>
      </View>
      <View style={styles.card}>
        {logged && routine.log ? (
          <View style={styles.row}>
            <Text style={styles.label}>{routine.log.name}</Text>
            <Text style={styles.value}>{`${minutes} min`}</Text>
          </View>
        ) : null}
        <View style={styles.row}>
          <Text style={styles.label}>Brought back</Text>
          <Text style={styles.value}>{`${result.broughtBack} ${result.broughtBack === 1 ? 'time' : 'times'}`}</Text>
        </View>
      </View>
      <View style={styles.buttons}>
        {result.outcome === 'ended' ? <Button onPress={onAgain}>Start again</Button> : null}
        <Button
          variant="primary"
          onPress={onClose}
        >
          Close
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 22 },
  heading: { alignItems: 'center', gap: 6 },
  name: { color: Colors.text.primary, fontSize: 24, fontWeight: '700', textAlign: 'center' },
  sub: { color: Colors.text.light, fontSize: 14, textAlign: 'center' },
  card: { alignSelf: 'stretch', padding: 14, gap: 10, borderRadius: 14, backgroundColor: Colors.bg.input },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  label: { flexShrink: 1, color: Colors.text.light, fontSize: 14 },
  value: { color: Colors.text.primary, fontSize: 14, fontWeight: '700', flexShrink: 0 },
  buttons: { alignSelf: 'stretch', gap: 10 },
});
