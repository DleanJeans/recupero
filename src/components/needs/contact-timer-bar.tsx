import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTick } from '../../hooks/use-tick';
import type { ContactTimer } from '../../types/person';
import { Colors } from '../../utils/colors';
import { CONTACT_EMOJIS, CONTACT_LABELS } from '../../utils/people-utils';
import { formatClockDuration } from '../../utils/time-utils';
import { Button } from '../button';
import { Text } from '../text';

interface ContactTimerBarProps {
  timer: ContactTimer;
  /** Called with the moment Stop was pressed. */
  onStop: (endTs: number) => void;
  onDiscard: () => void;
}

/** Shows a running contact timer (talking, call, chat) with Stop & log and Discard. */
export function ContactTimerBar({ timer, onStop, onDiscard }: ContactTimerBarProps) {
  const now = useTick();
  return (
    <View style={styles.bar}>
      <View style={styles.info}>
        <Text
          style={styles.label}
          numberOfLines={1}
        >
          {`${CONTACT_EMOJIS[timer.kind]} ${CONTACT_LABELS[timer.kind]}`}
        </Text>
        <Text
          style={styles.clock}
          numberOfLines={1}
        >
          {formatClockDuration(now - timer.startTs)}
        </Text>
      </View>
      <Button onPress={onDiscard}>Discard</Button>
      <Button
        variant="primary"
        onPress={() => onStop(Date.now())}
      >
        Stop
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: Colors.bg.input,
  },
  info: { flex: 1, minWidth: 0 },
  label: { color: Colors.text.light, fontSize: 12, fontWeight: '600' },
  clock: { color: Colors.type.desirable, fontSize: 22, fontWeight: '700', minWidth: 80 },
});
