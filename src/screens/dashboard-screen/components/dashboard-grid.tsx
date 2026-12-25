import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type PanResponderGestureState, ScrollView, StyleSheet, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMeasuredWidth } from '../../../hooks/use-wide-layout';
import type { DashboardWidget } from '../../../types/dashboard';
import {
  DASHBOARD_GAP,
  findWidgetAt,
  getCellRect,
  getDashboardColumns,
  getGridHeight,
  moveWidgetTo,
  packWidgets,
} from '../../../utils/dashboard-utils';
import { lockWebTextSelection } from '../../../utils/web-text-selection';
import { WIDE_CONTENT_MAX } from '../../../utils/wide-layout-utils';
import { DashboardCell } from './dashboard-cell';

/** At most one reorder in this time, so widgets don't jump back and forth under the finger. */
const REORDER_MS = 220;
/** While the finger rests within this distance, the dragged widget swaps with each other one only once. */
const REST_DISTANCE = 24;
/** Dragging this close to the top or bottom edge scrolls. */
const SCROLL_EDGE = 60;
const SCROLL_STEP = 8;
const SCROLL_TICK_MS = 16;

interface Drag {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
  scrollY: number;
  dx: number;
  dy: number;
  /** Finger height on the screen. */
  pageY: number;
  lastReorder: number;
  /** Where the finger rests, and the widgets already swapped with there. */
  rest: { x: number; y: number; swapped: Set<string> };
}

interface DashboardGridProps {
  widgets: readonly DashboardWidget[];
  editing: boolean;
  onReorder: (widgets: DashboardWidget[]) => void;
  onOptions: (widgetId: string) => void;
  onRemove: (widgetId: string) => void;
  /** Below the widgets, e.g. the "Add widget" tile. */
  footer?: React.ReactNode;
}

/** The widgets on their grid. While editing they can be dragged to another place; the others move out of the way. */
export function DashboardGrid({ widgets, editing, onReorder, onOptions, onRemove, footer }: DashboardGridProps) {
  const insets = useSafeAreaInsets();
  const [width, onLayout] = useMeasuredWidth();
  /** The order while dragging; saved when the widget is let go. */
  const [draft, setDraft] = useState<DashboardWidget[]>();
  const [dragId, setDragId] = useState<string>();
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const drag = useRef<Drag | undefined>(undefined);
  const scrollRef = useRef<ScrollView>(null);
  const frameRef = useRef<View>(null);
  const frame = useRef({ top: 0, height: 0 });
  const scrollY = useRef(0);
  const contentHeight = useRef(0);
  const unlockSelection = useRef<(() => void) | undefined>(undefined);

  const shown = draft ?? widgets;
  const columns = getDashboardColumns(width);
  const columnWidth = (width - (columns - 1) * DASHBOARD_GAP) / columns;
  const { cells, rows } = useMemo(() => packWidgets(shown, columns), [shown, columns]);
  const cellById = useMemo(() => new Map(cells.map(cell => [cell.id, cell])), [cells]);
  const latest = useRef({ shown, cells, columnWidth });
  latest.current = { shown, cells, columnWidth };

  const update = useCallback(() => {
    const current = drag.current;
    if (!current) return;
    const x = current.left + current.dx;
    const y = current.top + current.dy + scrollY.current - current.scrollY;
    dragX.value = x;
    dragY.value = y;
    if (Date.now() - current.lastReorder < REORDER_MS) return;
    const layout = latest.current;
    const middle = { x: x + current.width / 2, y: y + current.height / 2 };
    const last = layout.shown.at(-1)?.id;
    const bottom = Math.max(
      ...layout.cells.filter(({ id }) => id !== current.id).map(cell => getGridHeight(cell.y + cell.h)),
      0,
    );
    // Below everything means last
    const toEnd = middle.y > bottom && last !== current.id;
    const target = toEnd ? last : findWidgetAt(layout.cells, middle, layout.columnWidth, current.id);
    if (Math.hypot(middle.x - current.rest.x, middle.y - current.rest.y) > REST_DISTANCE) {
      current.rest = { ...middle, swapped: new Set() };
    }
    if (!target || (!toEnd && current.rest.swapped.has(target))) return;
    current.rest.swapped.add(target);
    current.lastReorder = Date.now();
    setDraft(moveWidgetTo(layout.shown, current.id, target));
  }, [dragX, dragY]);

  // Scroll near an edge, and catch up when the finger rests
  useEffect(() => {
    if (!dragId) return;
    const interval = setInterval(() => {
      const current = drag.current;
      if (!current) return;
      const { top, height } = frame.current;
      const direction = current.pageY > top + height - SCROLL_EDGE ? 1 : current.pageY < top + SCROLL_EDGE ? -1 : 0;
      const max = Math.max(0, contentHeight.current - height);
      const next = Math.min(max, Math.max(0, scrollY.current + direction * SCROLL_STEP));
      if (next !== scrollY.current) {
        scrollY.current = next;
        scrollRef.current?.scrollTo({ y: next, animated: false });
      }
      // Also when nothing scrolls: the finger may have stopped right after a reorder, over another widget
      update();
    }, SCROLL_TICK_MS);
    return () => clearInterval(interval);
  }, [dragId, update]);

  useEffect(() => () => unlockSelection.current?.(), []);

  // Show a widget that was just added at the end
  const count = useRef(widgets.length);
  useEffect(() => {
    if (editing && widgets.length > count.current) {
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    }
    count.current = widgets.length;
  }, [editing, widgets.length]);

  const start = (widgetId: string, gesture: PanResponderGestureState) => {
    const cell = cellById.get(widgetId);
    if (!cell) return;
    const rect = getCellRect(cell, columnWidth);
    drag.current = {
      id: widgetId,
      ...rect,
      scrollY: scrollY.current,
      dx: gesture.dx,
      dy: gesture.dy,
      // The finger's place is known from the first move on; until then, stay clear of the edges
      pageY: gesture.y0 || frame.current.top + frame.current.height / 2,
      lastReorder: 0,
      rest: { x: rect.left, y: rect.top, swapped: new Set() },
    };
    dragX.value = rect.left;
    dragY.value = rect.top;
    frameRef.current?.measureInWindow((_x, top, _width, height) => {
      frame.current = { top, height };
    });
    unlockSelection.current = lockWebTextSelection();
    setDraft([...widgets]);
    setDragId(widgetId);
  };

  const move = (gesture: PanResponderGestureState) => {
    if (!drag.current) return;
    drag.current.dx = gesture.dx;
    drag.current.dy = gesture.dy;
    drag.current.pageY = gesture.moveY;
    update();
  };

  const end = () => {
    if (!drag.current) return;
    drag.current = undefined;
    unlockSelection.current?.();
    const order = latest.current.shown;
    if (order.some((widget, index) => widget.id !== widgets[index]?.id)) onReorder([...order]);
    setDraft(undefined);
    setDragId(undefined);
  };

  return (
    <View
      ref={frameRef}
      style={styles.frame}
      onLayout={event => {
        frame.current.height = event.nativeEvent.layout.height;
      }}
      collapsable={false}
    >
      <ScrollView
        ref={scrollRef}
        scrollEnabled={dragId == null}
        contentContainerStyle={[styles.content, { paddingBottom: 96 + insets.bottom }]}
        onScroll={event => {
          // While dragging, the position set above is newer than what the event reports
          if (!drag.current) scrollY.current = event.nativeEvent.contentOffset.y;
        }}
        onContentSizeChange={(_width, height) => {
          contentHeight.current = height;
        }}
        scrollEventThrottle={16}
      >
        <View
          onLayout={onLayout}
          style={{ height: getGridHeight(rows) }}
        >
          {width > 0 &&
            // Kept in the saved order, so a reorder never moves a cell in the tree and cuts off the drag
            widgets.map(widget => {
              const cell = cellById.get(widget.id);
              if (!cell) return null;
              return (
                <DashboardCell
                  key={widget.id}
                  widget={widget}
                  rect={getCellRect(cell, columnWidth)}
                  editing={editing}
                  dragging={dragId === widget.id}
                  dragX={dragX}
                  dragY={dragY}
                  onDragStart={gesture => start(widget.id, gesture)}
                  onDragMove={move}
                  onDragEnd={end}
                  onOptions={() => onOptions(widget.id)}
                  onRemove={() => onRemove(widget.id)}
                />
              );
            })}
        </View>
        {footer}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  content: {
    paddingHorizontal: 16,
    width: '100%',
    maxWidth: WIDE_CONTENT_MAX,
    alignSelf: 'center',
    gap: DASHBOARD_GAP,
  },
});
