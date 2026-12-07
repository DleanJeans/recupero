import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useDeadlockStore } from '../../../store/deadlock-store';
import { Colors } from '../../../utils/colors';
import { getHeroName } from '../../../utils/deadlock-utils';

interface DeadlockHeroAvatarProps {
  heroId: number;
  width?: number;
  height?: number;
}

/** The hero's portrait in a rounded rectangle; a tile with the hero's first letter when there is no image. */
export function DeadlockHeroAvatar({ heroId, width = 48, height = 64 }: DeadlockHeroAvatarProps) {
  const uri = useDeadlockStore(state => state.heroImages[heroId]);
  const name = useDeadlockStore(state => getHeroName(state.heroNames, heroId));
  const [failedUri, setFailedUri] = useState<string>();
  const showImage = uri != null && failedUri !== uri;

  return (
    <View
      style={[styles.frame, { width, height }]}
      accessibilityLabel={name}
    >
      {showImage ? (
        <Image
          source={{ uri }}
          resizeMode="cover"
          style={styles.image}
          onError={() => setFailedUri(uri)}
        />
      ) : (
        <Text style={styles.initial}>{name.charAt(0).toUpperCase()}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.bg.input,
  },
  image: { width: '100%', height: '100%' },
  initial: { color: Colors.text.muted, fontSize: 20, fontWeight: '700' },
});
