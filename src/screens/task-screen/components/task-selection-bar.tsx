import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppModal } from '../../../components/app-modal';
import { SheetOption } from '../../../components/behavior-action-sheet';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import { useIsWide } from '../../../hooks/use-wide-layout';
import type { TaskList } from '../../../types/task';
import { Colors } from '../../../utils/colors';
import { WIDE_BAR_MAX } from '../../../utils/wide-layout-utils';

const MOVE_TARGETS: { list: TaskList; label: string; icon: 'list-outline' | 'cart-outline' | 'moon-outline' }[] = [
  { list: 'next', label: 'Move to Today', icon: 'list-outline' },
  { list: 'shopping', label: 'Move to Shopping', icon: 'cart-outline' },
  { list: 'someday', label: 'Move to Later', icon: 'moon-outline' },
];

interface TaskSelectionBarProps {
  count: number;
  onCancel: () => void;
  onEdit: () => void;
  onMove: (list: TaskList) => void;
}

/** Bottom bar of select mode on Tasks: how many are picked, Move and Edit. */
export function TaskSelectionBar({ count, onCancel, onEdit, onMove }: TaskSelectionBarProps) {
  const insets = useSafeAreaInsets();
  const [moveOpen, setMoveOpen] = useState(false);
  const wide = useIsWide();

  return (
    <>
      {/* The bottom nav sits below this screen and already pads for the system inset. Wide windows: a floating bar. */}
      <View
        style={[styles.dock, wide && styles.dockWide]}
        pointerEvents="box-none"
      >
        <View style={[styles.bar, wide && styles.barWide]}>
          <Button
            variant="ghost"
            size="sm"
            onPress={onCancel}
            accessibilityLabel="Cancel selection"
          >
            Cancel
          </Button>
          <Text
            style={styles.count}
            numberOfLines={1}
          >
            {`${count} selected`}
          </Text>
          <Button
            size="sm"
            disabled={count === 0}
            onPress={() => setMoveOpen(true)}
          >
            Move
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={count === 0}
            onPress={onEdit}
          >
            {`Edit ${count}`}
          </Button>
        </View>
      </View>
      {moveOpen && (
        <AppModal
          visible
          transparent
          animationType="fade"
          onRequestClose={() => setMoveOpen(false)}
        >
          <View style={styles.overlay}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setMoveOpen(false)}
              accessibilityLabel="Close menu"
            />
            <View style={[styles.sheet, { paddingBottom: 16 + insets.bottom }]}>
              <View style={styles.grabber} />
              {MOVE_TARGETS.map(target => (
                <SheetOption
                  key={target.list}
                  icon={target.icon}
                  label={target.label}
                  onPress={() => {
                    setMoveOpen(false);
                    onMove(target.list);
                  }}
                />
              ))}
            </View>
          </View>
        </AppModal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  dockWide: { alignItems: 'center', paddingHorizontal: 16, paddingBottom: 16 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.bg.card,
    borderTopWidth: 1,
    borderTopColor: Colors.border.default,
  },
  barWide: {
    width: '100%',
    maxWidth: WIDE_BAR_MAX,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border.default,
  },
  count: { flex: 1, color: Colors.text.primary, fontSize: 15, fontWeight: '600' },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    backgroundColor: Colors.bg.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border.dim,
    marginBottom: 14,
  },
});
