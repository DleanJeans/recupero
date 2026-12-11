import React from 'react';
import { Modal, type ModalProps, Pressable, StyleSheet, View } from 'react-native';
import { useIsWide } from '../hooks/use-wide-layout';
import { WIDE_DIALOG_MAX } from '../utils/wide-layout-utils';

interface AppModalProps extends ModalProps {
  /** Widest the dialog or sheet grows on wide and landscape windows. */
  wideMaxWidth?: number;
}

/**
 * React Native's Modal for popup dialogs and bottom sheets. On wide and landscape windows the content sits in a
 * centred column (WIDE_DIALOG_MAX wide by default) instead of stretching across the window; tapping outside the
 * column closes it like the dialog's own backdrop. Phones in portrait get the plain Modal.
 */
export function AppModal({ wideMaxWidth = WIDE_DIALOG_MAX, children, ...props }: AppModalProps) {
  const wide = useIsWide();
  if (!wide || !props.transparent) return <Modal {...props}>{children}</Modal>;
  const close = () => props.onRequestClose?.({} as never);
  return (
    <Modal {...props}>
      <View style={styles.fill}>
        {/* Dimmed sides close the dialog like its own backdrop; they sit beside the column, not under it */}
        <Pressable
          style={styles.outside}
          onPress={close}
          accessibilityLabel="Close"
        />
        <View style={[styles.column, { flexBasis: wideMaxWidth, maxWidth: wideMaxWidth }]}>{children}</View>
        <Pressable
          style={styles.outside}
          onPress={close}
          accessibilityLabel="Close"
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, flexDirection: 'row' },
  outside: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  column: { flexGrow: 0, flexShrink: 1 },
});
