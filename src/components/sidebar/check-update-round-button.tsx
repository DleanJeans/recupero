import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useCheckUpdate } from '../../hooks/use-check-update';
import { Colors } from '../../utils/colors';
import { updateButtonState } from '../../utils/update-flow-utils';
import { Button } from '../button';

/**
 * In the header of All screens, beside Edit: a cloud looks for an app update, a reload arrow with a red dot
 * restarts into the one that is ready.
 */
export function CheckUpdateRoundButton() {
  const { status, isReady, unavailable, busy, run } = useCheckUpdate();
  const { icon, label, dot } = updateButtonState(status, isReady);
  return (
    <Button
      variant="icon"
      style={styles.round}
      onPress={busy ? undefined : run}
      disabled={unavailable}
      accessibilityLabel={label}
      accessibilityState={{ busy }}
    >
      {busy ? (
        <ActivityIndicator
          size="small"
          color={Colors.text.primary}
        />
      ) : (
        <Ionicons
          name={icon}
          size={20}
          color={Colors.text.primary}
        />
      )}
      {dot && <View style={styles.dot} />}
    </Button>
  );
}

const styles = StyleSheet.create({
  // Same circle as the Edit button next to it
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.bg.input },
  dot: {
    position: 'absolute',
    top: 1,
    right: 1,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: Colors.cooldown.red,
  },
});
