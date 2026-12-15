import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import ConfettiCannon from 'react-native-confetti-cannon';

/** Confetti burst. Memoized with no props so the dialog's text updates never re-render its particles. */
export const LevelUpConfetti = memo(function LevelUpConfetti() {
  return (
    <View
      style={StyleSheet.absoluteFill}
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
