import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef } from 'react';
import { PanResponder, type PanResponderGestureState, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Button } from '../../../components/button';
import { WidgetCard } from '../../../components/dashboard/widget-card';
import type { DashboardWidget } from '../../../types/dashboard';
import { Colors } from '../../../utils/colors';
import { type PixelRect, WIDGET_INFO } from '../../../utils/dashboard-utils';

const MOVE_MS = 180;
/** A mouse that moves further than this is dragging, not clicking. */
const DRAG_SLOP = 6;
/** With a mouse the whole widget can be dragged; touch needs the handle, so the page can still scroll. */
const HAS_MOUSE =
  Platform.OS === 'web' && typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches === true;

interface DashboardCellProps {
  widget: DashboardWidget;
  rect: PixelRect;
  editing: boolean;
  dragging: boolean;
  /** Where the dragged widget is now. */
  dragX: SharedValue<number>;
  dragY: SharedValue<number>;
  onDragStart: (gesture: PanResponderGestureState) => void;
  onDragMove: (gesture: PanResponderGestureState) => void;
  onDragEnd: () => void;
  onOptions: () => void;
  onRemove: () => void;
}

/** One widget in its place on the grid. While editing it gets a remove button and a drag handle, and a tap opens its
 *  options. */
export function DashboardCell(props: DashboardCellProps) {
  const { widget, rect, editing, dragging, dragX, dragY, onOptions, onRemove } = props;
  const { name } = WIDGET_INFO[widget.type] ?? { name: 'Widget' };
  const x = useSharedValue(rect.left);
  const y = useSharedValue(rect.top);
  const wasDragging = useRef(false);
  // The responder lives as long as the cell, so it reads the newest callbacks from here
  const latest = useRef(props);
  latest.current = props;

  useEffect(() => {
    if (dragging) {
      wasDragging.current = true;
      return;
    }
    if (wasDragging.current) {
      // Let go: slide from the finger to its place
      wasDragging.current = false;
      x.value = dragX.value;
      y.value = dragY.value;
    }
    x.value = withTiming(rect.left, { duration: MOVE_MS });
    y.value = withTiming(rect.top, { duration: MOVE_MS });
  }, [dragging, rect.left, rect.top, x, y, dragX, dragY]);

  const position = useAnimatedStyle(() => ({
    transform: [{ translateX: dragging ? dragX.value : x.value }, { translateY: dragging ? dragY.value : y.value }],
  }));

  const responders = useMemo(() => {
    const create = (isHandle: boolean) => {
      const moved = (gesture: PanResponderGestureState) => Math.hypot(gesture.dx, gesture.dy) > DRAG_SLOP;
      return PanResponder.create({
        onStartShouldSetPanResponder: () => isHandle,
        onMoveShouldSetPanResponder: (_event, gesture) => isHandle || moved(gesture),
        onMoveShouldSetPanResponderCapture: (_event, gesture) => !isHandle && moved(gesture),
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (_event, gesture) => latest.current.onDragStart(gesture),
        onPanResponderMove: (_event, gesture) => latest.current.onDragMove(gesture),
        onPanResponderRelease: () => latest.current.onDragEnd(),
        onPanResponderTerminate: () => latest.current.onDragEnd(),
      });
    };
    return { handle: create(true), cell: create(false) };
  }, []);

  return (
    <Animated.View
      style={[styles.cell, { width: rect.width, height: rect.height }, dragging && styles.dragging, position]}
      {...(editing && HAS_MOUSE ? responders.cell.panHandlers : null)}
    >
      <WidgetCard
        widget={widget}
        inert={editing}
        style={editing && styles.editingCard}
      />
      {editing && (
        <>
          <Pressable
            style={styles.options}
            onPress={onOptions}
            accessibilityRole="button"
            accessibilityLabel={`Change ${name}`}
          />
          <Button
            variant="icon"
            style={styles.remove}
            onPress={onRemove}
            accessibilityLabel={`Remove ${name}`}
          >
            <View style={styles.round}>
              <Ionicons
                name="close"
                size={18}
                color={Colors.text.primary}
              />
            </View>
          </Button>
          <View
            style={styles.handle}
            accessibilityLabel={`Move ${name}`}
            {...responders.handle.panHandlers}
          >
            <View style={styles.round}>
              <Ionicons
                name="reorder-three"
                size={18}
                color={Colors.text.primary}
              />
            </View>
          </View>
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cell: { position: 'absolute', left: 0, top: 0 },
  dragging: {
    zIndex: 2,
    elevation: 12,
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  editingCard: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.border.light,
    padding: 10.5,
    paddingRight: 38,
  },
  options: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: 16 },
  remove: { position: 'absolute', top: 0, right: 0 },
  handle: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'grab', touchAction: 'none' } as object) : null),
  },
  round: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.border.dim,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
