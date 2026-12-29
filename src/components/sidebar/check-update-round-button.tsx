import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { useCheckUpdate } from '../../hooks/use-check-update';
import { Colors } from '../../utils/colors';
import { updateButtonState } from '../../utils/update-flow-utils';
import { Button } from '../button';

/**
 * In the header of All screens, beside Edit: a cloud looks for an app update, a reload arrow with a red dot
 * restarts into the one that is ready.
 */
export function CheckUpdateRoundButton({ style }: { style: StyleProp<ViewStyle> }) {
  const { status, isReady, unavailable, busy, run } = useCheckUpdate();
  const { icon, label, dot } = updateButtonState(status, isReady);
  return (
    <Button
      variant="icon"
      style={style}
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
