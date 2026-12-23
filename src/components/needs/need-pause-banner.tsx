import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useNeedsStore } from '../../store/needs-store';
import type { NeedId } from '../../types/need';
import { Colors } from '../../utils/colors';
import { formatNeedPause, getActiveNeedPause } from '../../utils/need-pause-utils';
import { formatCompactDate, formatTime } from '../../utils/time-utils';
import { Text } from '../text';

/** On a paused need's screen: how long the pause lasts, and Resume. Draws nothing while it isn't paused. */
export function NeedPauseBanner({ needId, now }: { needId: NeedId; now: number }) {
  const config = useNeedsStore(state => state.needs[needId]);
  const resumeNeed = useNeedsStore(state => state.resumeNeed);
  const pause = config && getActiveNeedPause(config, now);
  if (!pause) return null;
  return (
    <View style={styles.banner}>
      <Ionicons
        name="pause-circle"
        size={20}
        color={Colors.text.light}
      />
      <Text style={styles.text}>{formatNeedPause(pause, now, ts => formatTime(ts), formatCompactDate)}</Text>
      <Pressable
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        onPress={() => resumeNeed(needId)}
        hitSlop={6}
        accessibilityRole="button"
      >
        <Text
          style={styles.buttonText}
          numberOfLines={1}
        >
          Resume
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 10,
    backgroundColor: Colors.bg.input,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  text: { flex: 1, color: Colors.text.secondary, fontSize: 14 },
  button: {
    flexShrink: 0,
    borderRadius: 8,
    backgroundColor: Colors.bg.elevated,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  buttonText: { color: Colors.text.primary, fontSize: 13, fontWeight: '700' },
  pressed: { opacity: 0.7 },
});
