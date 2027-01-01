import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../../../utils/colors';

interface Props {
  /** Share (0..1) of days with a vote per part of the period, oldest first. */
  bars: readonly number[];
  color: string;
}

const HEIGHT = 20;

/** Tiny bars under a tube: when in the period the votes came. */
export function StrengthStrip({ bars, color }: Props) {
  return (
    <View style={styles.strip}>
      {bars.map((share, index) => (
        <View
          // Fixed positions in time
          // biome-ignore lint/suspicious/noArrayIndexKey: bars never reorder
          key={index}
          style={[
            styles.bar,
            { height: Math.max(4, share * HEIGHT), backgroundColor: share > 0 ? color : Colors.bg.input },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 2,
    height: HEIGHT,
    marginTop: 8,
    alignSelf: 'stretch',
  },
  bar: { flex: 1, maxWidth: 8, borderRadius: 2 },
});
