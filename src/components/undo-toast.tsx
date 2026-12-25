import { useIsFocused } from '@react-navigation/native';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUndoToastStore } from '../store/undo-toast-store';
import { Colors } from '../utils/colors';
import { WIDE_TOAST_MAX } from '../utils/wide-layout-utils';
import { Button } from './button';
import { Text } from './text';

const SHOWN_MS = 6000;

/** What was just done, with Undo, for a few seconds at the bottom of the screen it is on. */
export function UndoToast() {
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const toast = useUndoToastStore(state => state.toast);
  const hide = useUndoToastStore(state => state.hide);
  const key = toast?.key;

  useEffect(() => {
    if (key == null || !focused) return;
    const timeout = setTimeout(hide, SHOWN_MS);
    return () => clearTimeout(timeout);
  }, [key, focused, hide]);

  if (!toast || !focused) return null;
  return (
    <View
      style={[styles.wrap, { bottom: 16 + insets.bottom }]}
      pointerEvents="box-none"
    >
      <View
        style={styles.card}
        accessibilityLiveRegion="polite"
      >
        <View style={styles.texts}>
          <Text
            style={styles.title}
            numberOfLines={1}
          >
            {toast.title}
          </Text>
          {toast.body != null && (
            <Text
              style={styles.body}
              numberOfLines={1}
            >
              {toast.body}
            </Text>
          )}
        </View>
        <Button
          style={styles.undo}
          onPress={() => {
            toast.onUndo();
            hide();
          }}
        >
          <Text style={styles.undoText}>Undo</Text>
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  card: {
    width: '100%',
    maxWidth: WIDE_TOAST_MAX,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.bg.elevated,
    borderRadius: 14,
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 6,
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  texts: { flex: 1 },
  title: { color: Colors.text.primary, fontSize: 14, fontWeight: '700' },
  body: { color: Colors.text.light, fontSize: 12.5 },
  undo: { minHeight: 44, justifyContent: 'center', paddingVertical: 0 },
  undoText: { color: Colors.text.primary, fontSize: 14, fontWeight: '700' },
});
