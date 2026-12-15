import { memo } from 'react';
import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import ConfettiCannon from 'react-native-confetti-cannon';

/** Confetti burst. Memoized with no props so the dialog's text updates never re-render its particles. */
/** On web the dialog sits in a centred column, so pin the layer to the whole window: confetti spans it edge to edge. */
const webWindowLayer = (
  Platform.OS === 'web' ? { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0 } : {}
) as ViewStyle;

export const LevelUpConfetti = memo(function LevelUpConfetti() {
  return (
    <View
      style={[StyleSheet.absoluteFill, webWindowLayer]}
      pointerEvents="none"
    >
      <ConfettiCannon
        count={80}
        origin={{ x: 0, y: 0 }}
        explosionSpeed={350}
        fallSpeed={2000}
        fadeOut
        autoStart
      />
    </View>
  );
});
