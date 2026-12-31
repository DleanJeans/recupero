import React from 'react';
import { StyleSheet, View } from 'react-native';

interface BlackAndWhiteProps {
  /** Width and height of the round box the icon sits in. */
  size: number;
  /** The colour behind the icon: solid, because the iPhone's version greys whatever is under it. */
  background: string;
  children: React.ReactNode;
}

const IS_IOS = process.env.EXPO_OS === 'ios';

/**
 * Takes the colour out of an icon or photo. Android and the web have a grayscale filter; on the iPhone React Native has
 * none, so a grey layer on top takes the colour (its saturation) away instead.
 */
export function BlackAndWhite({ size, background, children }: BlackAndWhiteProps) {
  return (
    <View
      style={[
        styles.box,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: background },
        !IS_IOS && styles.filter,
      ]}
    >
      {children}
      {IS_IOS ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.cover]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', isolation: 'isolate' },
  filter: { filter: 'grayscale(1)' },
  cover: { backgroundColor: '#808080', mixBlendMode: 'saturation' },
});
