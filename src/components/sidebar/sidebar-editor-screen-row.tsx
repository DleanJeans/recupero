import { Ionicons } from '@expo/vector-icons';
import React, { useRef } from 'react';
import { PanResponder, Platform, StyleSheet, View } from 'react-native';
import { getSidebarScreen } from '../../data/sidebar-screens';
import { Colors } from '../../utils/colors';
import { lockWebTextSelection } from '../../utils/web-text-selection';
import { Button } from '../button';
import { Text } from '../text';
import { SidebarIcon } from './sidebar-icon';

interface SidebarEditorScreenRowProps {
  id: string;
  hidden: boolean;
  dragging: boolean;
  onDragStart: (key: string) => void;
  onDragMove: (dy: number, pageY: number) => void;
  onDragEnd: () => void;
  /** Moves it by whole rows, for screen readers. */
  onNudge: (key: string, by: number) => void;
  onToggle: (id: string) => void;
}

/** A screen in Customize: drag the handle to move it, tap the sign to hide or show it. */
export function SidebarEditorScreenRow(props: SidebarEditorScreenRowProps) {
  const { id, hidden, dragging, onNudge, onToggle } = props;
  const latest = useRef(props);
  latest.current = props;
  const unlock = useRef<() => void>(() => {});
  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        unlock.current = lockWebTextSelection();
        latest.current.onDragStart(latest.current.id);
      },
      onPanResponderMove: (event, gesture) => latest.current.onDragMove(gesture.dy, event.nativeEvent.pageY),
      onPanResponderRelease: () => {
        unlock.current();
        latest.current.onDragEnd();
      },
      onPanResponderTerminate: () => {
        unlock.current();
        latest.current.onDragEnd();
      },
    }),
  ).current;

  const screen = getSidebarScreen(id);
  if (!screen) return null;
  return (
    <View style={[styles.row, hidden && styles.rowHidden, dragging && styles.rowDragging]}>
      <View
        style={styles.handle}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={`Move ${screen.label}`}
        accessibilityActions={[
          { name: 'increment', label: 'Move up' },
          { name: 'decrement', label: 'Move down' },
        ]}
        onAccessibilityAction={event => onNudge(id, event.nativeEvent.actionName === 'increment' ? -1 : 1)}
        {...responder.panHandlers}
      >
        <Ionicons
          name="reorder-three"
          size={22}
          color={Colors.text.muted}
        />
      </View>
      <SidebarIcon
        icon={screen.icon}
        size={19}
        color={Colors.text.secondary}
      />
      <Text
        style={[styles.label, hidden && styles.labelHidden]}
        numberOfLines={1}
      >
        {screen.label}
      </Text>
      <Button
        variant="icon"
        style={styles.toggle}
        onPress={() => onToggle(id)}
        accessibilityLabel={`${hidden ? 'Show' : 'Hide'} ${screen.label}`}
      >
        <Ionicons
          name={hidden ? 'add-circle-outline' : 'remove-circle-outline'}
          size={21}
          color={Colors.text.light}
        />
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    height: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 10,
    backgroundColor: '#242424',
  },
  rowHidden: { backgroundColor: Colors.bg.darker },
  rowDragging: { backgroundColor: Colors.border.dim },
  handle: {
    width: 40,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    // The browser must not scroll the list instead of dragging
    ...(Platform.OS === 'web' ? ({ cursor: 'grab', touchAction: 'none' } as object) : null),
  },
  label: { flex: 1, minWidth: 0, color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
  labelHidden: { color: Colors.text.light },
  toggle: { minHeight: 42 },
});
