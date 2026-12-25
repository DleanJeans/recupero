import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import { useFridgeUiStore } from '../../../store/fridge-ui-store';
import { Colors } from '../../../utils/colors';

const SHOWN_MS = 6000;

/** What was just done in the fridge, with Undo, for a few seconds. */
export function FridgeToast({ bottom }: { bottom: number }) {
  const toast = useFridgeUiStore(state => state.toast);
  const hide = useFridgeUiStore(state => state.hideToast);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(hide, SHOWN_MS);
    return () => clearTimeout(id);
  }, [toast, hide]);
  if (!toast) return null;
  const { undo } = toast;
  return (
    <View
      style={[styles.toast, { bottom }]}
      accessibilityLiveRegion="polite"
    >
      <Text style={styles.text}>{toast.text}</Text>
      {undo && (
        <Button
          variant="icon"
          style={styles.undo}
          onPress={() => {
            undo();
            hide();
          }}
          accessibilityLabel="Undo"
        >
          <Text style={styles.undoText}>Undo</Text>
        </Button>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 14,
    right: 14,
    maxWidth: 520,
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 16,
    paddingRight: 6,
    borderRadius: 14,
    backgroundColor: Colors.text.white,
    elevation: 6,
  },
  text: { flex: 1, minWidth: 0, color: Colors.bg.dark, fontSize: 14 },
  undo: { paddingHorizontal: 12 },
  undoText: { color: Colors.typeBtn.desirable, fontSize: 14, fontWeight: '700' },
});
