import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { useKeyboardVisible } from '../../hooks/use-keyboard-visible';
import { useSidebarLayout } from '../../hooks/use-sidebar-layout';
import { useSidebarStore } from '../../store/sidebar-store';
import type { SidebarSide } from '../../types/sidebar';
import { Colors } from '../../utils/colors';
import {
  moveSidebarRow,
  SIDEBAR_ROW_HEIGHTS,
  sidebarDropIndex,
  sidebarEditorRows,
  sidebarRowShift,
} from '../../utils/sidebar-layout-utils';
import { Text } from '../text';
import { SidebarEditorScreenRow } from './sidebar-editor-screen-row';
import { SidebarEditorSectionRow } from './sidebar-editor-section-row';
import { SidebarOptionRow } from './sidebar-option-row';

const SIDES: ReadonlyArray<{ value: SidebarSide; label: string }> = [
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
];
const ON_OFF = [
  { value: true, label: 'On' },
  { value: false, label: 'Off' },
] as const;

/** Dragging this close to the top or bottom of the list scrolls it. */
const EDGE_PX = 56;
const EDGE_SPEED_PX = 9;
const FRAME_MS = 16;
/** Room under the list, so a section name near the end can still scroll above the keyboard. */
const KEYBOARD_ROOM = 340;

interface Drag {
  key: string;
  from: number;
  to: number;
}

interface SidebarEditorProps {
  /** Always show, the side and names, which only the phone has. */
  phoneOptions?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}

/** Customize: options, then every screen by section to drag, hide or show, with names and sections to edit. */
export function SidebarEditor({ phoneOptions = false, contentStyle }: SidebarEditorProps) {
  const layout = useSidebarLayout();
  const { alwaysShow, side, showNames, liveValues, setAlwaysShow, setSide, setShowNames, setLiveValues } =
    useSidebarStore();
  const setLayout = useSidebarStore(state => state.setLayout);
  const toggleScreen = useSidebarStore(state => state.toggleScreen);
  const addSection = useSidebarStore(state => state.addSection);
  const keyboardUp = useKeyboardVisible();
  const rows = useMemo(() => sidebarEditorRows(layout), [layout]);
  const [drag, setDrag] = useState<Drag>();

  const scrollRef = useRef<ScrollView>(null);
  const frameRef = useRef<View>(null);
  const listTop = useRef(0);
  const scrollY = useRef(0);
  const maxScroll = useRef(0);
  const frame = useRef({ top: 0, height: 0 });
  const dragY = useRef(new Animated.Value(0)).current;
  const live = useRef({ rows, drag, dy: 0, pageY: 0, startScroll: 0 });
  live.current.rows = rows;
  const autoScroll = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  useEffect(() => () => clearInterval(autoScroll.current), []);

  const follow = useCallback(() => {
    const { drag: current, dy, startScroll } = live.current;
    if (!current) return;
    const moved = dy + scrollY.current - startScroll;
    dragY.setValue(moved);
    const to = sidebarDropIndex(live.current.rows, current.from, moved);
    if (to === current.to) return;
    live.current.drag = { ...current, to };
    setDrag(live.current.drag);
  }, [dragY]);

  const startDrag = useCallback(
    (key: string) => {
      const from = live.current.rows.findIndex(row => row.key === key);
      if (from < 0) return;
      frameRef.current?.measureInWindow((_x, y, _width, height) => {
        frame.current = { top: y, height };
      });
      dragY.setValue(0);
      Object.assign(live.current, { drag: { key, from, to: from }, dy: 0, pageY: 0, startScroll: scrollY.current });
      setDrag(live.current.drag);
      clearInterval(autoScroll.current);
      autoScroll.current = setInterval(() => {
        const { pageY } = live.current;
        const { top, height } = frame.current;
        if (pageY === 0 || height === 0) return;
        const step = pageY < top + EDGE_PX ? -EDGE_SPEED_PX : pageY > top + height - EDGE_PX ? EDGE_SPEED_PX : 0;
        const next = Math.max(0, Math.min(maxScroll.current, scrollY.current + step));
        if (next === scrollY.current) return;
        scrollY.current = next;
        scrollRef.current?.scrollTo({ y: next, animated: false });
        follow();
      }, FRAME_MS);
    },
    [dragY, follow],
  );

  const moveDrag = useCallback(
    (dy: number, pageY: number) => {
      live.current.dy = dy;
      live.current.pageY = pageY;
      follow();
    },
    [follow],
  );

  const endDrag = useCallback(() => {
    clearInterval(autoScroll.current);
    const { drag: done } = live.current;
    live.current.drag = undefined;
    if (done && done.from !== done.to) setLayout(moveSidebarRow(live.current.rows, done.from, done.to));
    setDrag(undefined);
    dragY.setValue(0);
  }, [dragY, setLayout]);

  const nudge = useCallback(
    (key: string, by: number) => {
      const from = live.current.rows.findIndex(row => row.key === key);
      const to = from + by;
      if (from < 0 || to < 1 || to >= live.current.rows.length) return;
      setLayout(moveSidebarRow(live.current.rows, from, to));
    },
    [setLayout],
  );

  /** The keyboard covers the lower half, so the name being typed goes to the top. */
  const revealRow = (index: number) => {
    const top = rows.slice(0, index).reduce((sum, row) => sum + SIDEBAR_ROW_HEIGHTS[row.kind], listTop.current);
    setTimeout(() => scrollRef.current?.scrollTo({ y: top, animated: true }), 250);
  };

  let sectionCount = 0;
  return (
    <View
      ref={frameRef}
      style={styles.frame}
      collapsable={false}
      onLayout={event => {
        frame.current.height = event.nativeEvent.layout.height;
      }}
    >
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[contentStyle, keyboardUp && { paddingBottom: KEYBOARD_ROOM }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        scrollEnabled={!drag}
        scrollEventThrottle={FRAME_MS}
        onScroll={({ nativeEvent }) => {
          if (!live.current.drag) scrollY.current = nativeEvent.contentOffset.y;
        }}
        onContentSizeChange={(_width, height) => {
          maxScroll.current = Math.max(0, height - frame.current.height);
        }}
      >
        {phoneOptions && (
          <>
            <SidebarOptionRow
              label="Always show"
              value={alwaysShow}
              options={ON_OFF}
              onChange={setAlwaysShow}
            />
            <SidebarOptionRow
              label="Side"
              value={side}
              options={SIDES}
              onChange={setSide}
            />
            {alwaysShow && (
              <SidebarOptionRow
                label="Names under icons"
                value={showNames}
                options={ON_OFF}
                onChange={setShowNames}
              />
            )}
          </>
        )}
        <SidebarOptionRow
          label="Live values"
          value={liveValues}
          options={ON_OFF}
          onChange={setLiveValues}
        />
        <View
          onLayout={event => {
            listTop.current = event.nativeEvent.layout.y;
          }}
        >
          {rows.map((row, index) => {
            const shift = drag
              ? sidebarRowShift(index, drag.from, drag.to, SIDEBAR_ROW_HEIGHTS[rows[drag.from]?.kind ?? 'screen'])
              : 0;
            const style = { height: SIDEBAR_ROW_HEIGHTS[row.kind], transform: [{ translateY: shift }] };
            if (row.kind === 'section') {
              const first = sectionCount++ === 0;
              return (
                <View
                  key={row.key}
                  style={style}
                >
                  <SidebarEditorSectionRow
                    id={row.id}
                    name={row.name}
                    removable={!first}
                    onFocus={() => revealRow(index)}
                  />
                </View>
              );
            }
            if (row.kind === 'add') {
              return (
                <View
                  key={row.key}
                  style={[style, styles.addWrap]}
                >
                  <Pressable
                    style={({ pressed }) => [styles.add, pressed && styles.pressed]}
                    onPress={addSection}
                    accessibilityRole="button"
                  >
                    <Ionicons
                      name="add"
                      size={17}
                      color={Colors.text.light}
                    />
                    <Text style={styles.addText}>Add section</Text>
                  </Pressable>
                </View>
              );
            }
            if (row.kind === 'hidden') {
              return (
                <View
                  key={row.key}
                  style={[style, styles.hiddenHeader]}
                >
                  <Text style={styles.hiddenText}>Hidden, under More screens</Text>
                </View>
              );
            }
            const dragging = drag?.key === row.key;
            return (
              <Animated.View
                key={row.key}
                style={dragging ? [style, styles.dragging, { transform: [{ translateY: dragY }] }] : style}
              >
                <SidebarEditorScreenRow
                  id={row.id}
                  hidden={row.hidden}
                  dragging={dragging}
                  onDragStart={startDrag}
                  onDragMove={moveDrag}
                  onDragEnd={endDrag}
                  onNudge={nudge}
                  onToggle={toggleScreen}
                />
              </Animated.View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, minHeight: 0 },
  dragging: { zIndex: 10, elevation: 8 },
  addWrap: { justifyContent: 'center' },
  add: {
    height: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.border.light,
  },
  pressed: { opacity: 0.7 },
  addText: { color: Colors.text.light, fontSize: 14, fontWeight: '600' },
  hiddenHeader: { justifyContent: 'flex-end', paddingBottom: 8, paddingHorizontal: 6 },
  hiddenText: { color: Colors.text.muted, fontSize: 13, fontWeight: '700' },
});
