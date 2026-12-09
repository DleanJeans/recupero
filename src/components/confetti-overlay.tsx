import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import ConfettiCannon from 'react-native-confetti-cannon';
import { useProjectUnlockStore } from '../store/project-unlock-store';

/** Confetti for skill-tree unlocks. Behavior level-ups have their own dialog with confetti (LevelUpHost). */
export function ConfettiOverlay() {
  const [confettiKey, setConfettiKey] = useState(0);
  const [visible, setVisible] = useState(false);
  const [reduceMotionEnabled, setReduceMotionEnabled] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then(enabled => {
      if (mounted) setReduceMotionEnabled(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotionEnabled);
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  const trigger = useCallback(() => {
    setConfettiKey(k => k + 1);
    setVisible(true);
    setTimeout(() => setVisible(false), 5000);
  }, []);

  // Skill-tree node unlocks.
  const burstKey = useProjectUnlockStore(s => s.burstKey);
  useEffect(() => {
    if (burstKey > 0) trigger();
  }, [burstKey, trigger]);

  if (!visible || reduceMotionEnabled) return null;

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
    >
      <ConfettiCannon
        key={confettiKey}
        count={120}
        origin={{ x: 0, y: 0 }}
        explosionSpeed={350}
        fallSpeed={2000}
        fadeOut
        autoStart
      />
    </View>
  );
}
