import React from 'react';
import { StyleSheet, View } from 'react-native';
import { IconTile } from '../../../components/icon-tile';
import { Colors } from '../../../utils/colors';

const BUBBLE = 44;

/**
 * The pin of the place being placed: it stays in the middle while the map slides under it, with its radius drawn
 * to the map's scale.
 */
export function PlacePinTarget({ icon, radiusPx }: { icon: string; radiusPx: number }) {
  return (
    <View
      style={styles.center}
      pointerEvents="none"
    >
      <View
        style={[styles.radius, { width: radiusPx * 2, height: radiusPx * 2, borderRadius: radiusPx }]}
        pointerEvents="none"
      />
      <View style={styles.bubble}>
        <IconTile
          value={icon}
          size={28}
          radius={14}
          emojiSize={20}
          style={styles.tile}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  radius: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: Colors.cue.location,
    backgroundColor: `${Colors.cue.location}26`,
  },
  bubble: {
    width: BUBBLE,
    height: BUBBLE,
    borderRadius: BUBBLE / 2,
    borderWidth: 3,
    borderColor: Colors.cue.location,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tile: { backgroundColor: 'transparent' },
});
