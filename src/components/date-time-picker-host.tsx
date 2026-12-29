import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Keyboard, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';
import { useDateTimePickerStore } from '../store/date-time-picker-store';
import { cancelDateTimePicker, type DateTimePickerOptions } from '../utils/date-time-picker';
import { DateTimePickerSheet } from './date-time-picker-sheet';

const OPEN_MS = 240;
const CLOSE_MS = 180;

/**
 * iPhone: the date and time sheet that openDateTimePicker opens. Mount it once near the app root. It sits in its own
 * layer over the window, because iOS won't show a second Modal from the root while a dialog is open.
 */
export function DateTimePickerHost() {
  const request = useDateTimePickerStore(state => state.request);
  // Kept while the sheet slides away. Each request gets its own id, so the sheet starts fresh on it.
  const [shown, setShown] = useState<{ request: DateTimePickerOptions; id: number }>();
  const { height } = useWindowDimensions();
  const progress = useRef(new Animated.Value(0)).current;
  const open = request != null;
  if (request && request !== shown?.request) setShown({ request, id: (shown?.id ?? 0) + 1 });

  useEffect(() => {
    // The keyboard would cover the sheet
    if (open) Keyboard.dismiss();
    Animated.timing(progress, {
      toValue: open ? 1 : 0,
      duration: open ? OPEN_MS : CLOSE_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !open) setShown(undefined);
    });
  }, [open, progress]);

  if (process.env.EXPO_OS !== 'ios' || !shown) return null;
  const cancel = () => cancelDateTimePicker(shown.request);
  return (
    <FullWindowOverlay>
      <View
        style={styles.fill}
        onAccessibilityEscape={cancel}
      >
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]}>
          <Pressable
            style={styles.fill}
            onPress={cancel}
            accessibilityLabel="Cancel"
          />
        </Animated.View>
        <Animated.View
          style={{
            transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) }],
          }}
        >
          <DateTimePickerSheet
            key={shown.id}
            request={shown.request}
          />
        </Animated.View>
      </View>
    </FullWindowOverlay>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.55)' },
});
