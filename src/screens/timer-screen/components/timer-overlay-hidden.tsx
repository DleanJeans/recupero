import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import { useTimerOverlayChoice } from '../../../hooks/use-timer-overlay-choice';
import { hasRunningTimer, useTimerStore } from '../../../store/timer-store';
import { Colors } from '../../../utils/colors';

/** While a timer runs and the floating timer is hidden: a line that brings it back (REC-78). */
export function TimerOverlayHidden() {
  const running = useTimerStore(hasRunningTimer);
  const { hidden, allowed, setShown } = useTimerOverlayChoice();
  if (!running || !hidden || !allowed) return null;

  return (
    <View style={styles.row}>
      <Text
        style={styles.label}
        numberOfLines={1}
      >
        Floating timer is hidden
      </Text>
      <Button
        size="sm"
        variant="primary"
        onPress={() => setShown(true)}
      >
        Show
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    paddingVertical: 8,
    paddingLeft: 14,
    paddingRight: 8,
  },
  label: { flex: 1, minWidth: 0, color: Colors.text.secondary, fontSize: 14 },
});
