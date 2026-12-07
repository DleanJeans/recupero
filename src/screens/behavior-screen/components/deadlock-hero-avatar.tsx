import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useDeadlockStore } from '../../../store/deadlock-store';
import { Colors } from '../../../utils/colors';
import { DEADLOCK_LOSS_COLOR, DEADLOCK_WIN_COLOR, getHeroImageUrl, getHeroName } from '../../../utils/deadlock-utils';

interface DeadlockHeroAvatarProps {
  heroId: number;
  /** Outline colour: cyan for a win, orange for a loss, grey when the result is unknown. */
  won?: boolean;
  width?: number;
  height?: number;
}

/** The hero's portrait card in a rounded rectangle with a result-coloured outline; a letter tile if the image fails. */
export function DeadlockHeroAvatar({ heroId, won, width = 52, height = 68 }: DeadlockHeroAvatarProps) {
  const name = useDeadlockStore(state => getHeroName(state.heroNames, heroId));
  const uri = useDeadlockStore(state => getHeroImageUrl(state.heroCodes, heroId, getHeroName(state.heroNames, heroId)));
  const [failedUri, setFailedUri] = useState<string>();
  const outline = won == null ? Colors.text.faint : won ? DEADLOCK_WIN_COLOR : DEADLOCK_LOSS_COLOR;

  return (
    <View
      style={[styles.frame, { width, height, borderColor: outline }]}
      accessibilityLabel={name}
    >
      {failedUri !== uri ? (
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
    borderWidth: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.bg.input,
  },
  image: { width: '100%', height: '100%' },
  initial: { color: Colors.text.muted, fontSize: 20, fontWeight: '700' },
});
