import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBehaviorStore } from '../store/behavior-store';
import { useSettingsStore } from '../store/settings-store';
import type { RootStackParamList } from '../types/navigation';
import { Colors } from '../utils/colors';
import { toDateString } from '../utils/date-utils';
import { dragSidebarWidth, shouldOpenNavTab, sidebarShowsLabels } from '../utils/nav-layout-utils';
import { getUncompletedTaskCountForDate } from '../utils/task-utils';
import { lockWebTextSelection } from '../utils/web-text-selection';
import { Badge } from './badge';
import { ExtensionOutdatedNotice } from './extension-outdated-notice';
import { RunningTimerPill } from './running-timer-pill';
import { SidebarAccount } from './sidebar-account';
import { Text } from './text';
import { UpdateReadyPill } from './update-ready-pill';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];
const ITEMS: Array<{
  route: keyof Pick<RootStackParamList, 'Cues' | 'Cravings' | 'Home' | 'Day' | 'Tasks'>;
  label: string;
  icon: IoniconName;
}> = [
  // Cue → Craving → Routine, the habit loop, then the day and its tasks. The Routines tab is the Home route.
  { route: 'Cues', label: 'Cues', icon: 'eye' },
  { route: 'Cravings', label: 'Cravings', icon: 'flame' },
  { route: 'Home', label: 'Routines', icon: 'repeat' },
  { route: 'Day', label: 'Stats', icon: 'calendar' },
  { route: 'Tasks', label: 'Tasks', icon: 'checkmark-circle' },
];
export type BottomNavRoute = (typeof ITEMS)[number]['route'];

const BAR_PADDING = 4;
const WRAP_BOTTOM_PADDING = 10;
const HIGHLIGHT_DURATION_MS = 400;
const ITEM_MIN_HEIGHT = 48;
/** Height of the nav bar without the system inset, so floating UI can sit just above it. */
export const BOTTOM_NAV_HEIGHT = ITEM_MIN_HEIGHT + BAR_PADDING * 2 + 2 + WRAP_BOTTOM_PADDING;

interface BottomNavProps {
  activeRoute: BottomNavRoute;
  /** False on a screen beside the web sidebar: the highlighted tab then still opens its screen on top. */
  onTabRoute?: boolean;
  onNavigate: (route: BottomNavRoute) => void;
}

function useUncompletedTaskCount() {
  const dayCutoffHour = useSettingsStore(s => s.dayCutoffHour);
  const tasks = useBehaviorStore(s => s.tasks);
  const behaviors = useBehaviorStore(s => s.behaviors);
  const behaviorById = useMemo(() => new Map(behaviors.map(behavior => [behavior.id, behavior])), [behaviors]);
  const todayStr = toDateString(new Date(), dayCutoffHour);
  return getUncompletedTaskCountForDate(tasks, todayStr, dayCutoffHour, behaviorById);
}

export function BottomNav({ activeRoute, onNavigate }: BottomNavProps) {
  const insets = useSafeAreaInsets();
  const [barWidth, setBarWidth] = useState(0);
  const uncompletedTaskCount = useUncompletedTaskCount();
  const activeIndex = Math.max(
    0,
    ITEMS.findIndex(item => item.route === activeRoute),
  );
  const itemWidth = barWidth > 0 ? (barWidth - BAR_PADDING * 2) / ITEMS.length : 0;
  const highlightX = useSharedValue(0);
  const highlightPositioned = useRef(false);

  useEffect(() => {
    if (itemWidth <= 0) return;
    const nextX = activeIndex * itemWidth;
    if (!highlightPositioned.current) {
      highlightX.value = nextX;
      highlightPositioned.current = true;
      return;
    }
    highlightX.value = withTiming(nextX, { duration: HIGHLIGHT_DURATION_MS });
  }, [activeIndex, highlightX, itemWidth]);

  const highlightStyle = useAnimatedStyle(() => ({
    width: itemWidth,
    transform: [{ translateX: highlightX.value }],
  }));

  const startHighlightAnimation = (index: number) => {
    if (itemWidth <= 0) return;
    highlightPositioned.current = true;
    highlightX.value = withTiming(index * itemWidth, { duration: HIGHLIGHT_DURATION_MS });
  };

  return (
    <View style={[styles.wrap, { paddingBottom: insets.bottom + WRAP_BOTTOM_PADDING }]}>
      <View
        style={styles.bar}
        onLayout={event => setBarWidth(event.nativeEvent.layout.width)}
      >
        {itemWidth > 0 && <Animated.View style={[styles.highlight, highlightStyle]} />}
        {ITEMS.map((item, index) => {
          const active = activeRoute === item.route;
          const showTaskBadge = item.route === 'Tasks' && uncompletedTaskCount > 0;
          return (
            <Pressable
              key={item.route}
              style={({ pressed }) => [styles.item, pressed && styles.pressed]}
              onPress={() => {
                if (!active) {
                  startHighlightAnimation(index);
                  onNavigate(item.route);
                }
              }}
              accessibilityRole="button"
              accessibilityLabel={
                showTaskBadge ? `${item.label}, ${uncompletedTaskCount} uncompleted tasks` : item.label
              }
            >
              <View style={styles.iconWrap}>
                <Ionicons
                  name={active ? item.icon : getOutlineIcon(item.icon)}
                  size={22}
                  color={active ? Colors.text.primary : Colors.text.faint}
                />
                {showTaskBadge && (
                  <Badge
                    count={uncompletedTaskCount}
                    style={styles.badge}
                  />
                )}
              </View>
              <Text style={[styles.label, active && styles.labelActive]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const getOutlineIcon = (name: IoniconName) => (name + '-outline') as IoniconName;

interface SideNavProps extends BottomNavProps {
  width: number;
  /** Makes the right edge draggable; called with the width where the drag ended. */
  onResize?: (width: number) => void;
  /** The account row at the bottom opens Settings › Cloud sync */
  onOpenSettings: () => void;
  /** The running timer pill in the sidebar opens the Timer */
  onOpenTimer: () => void;
}

/** The five tabs as a column on the left, for wide and landscape windows (see nav-layout-utils). */
export function SideNav({
  activeRoute,
  onTabRoute = true,
  onNavigate,
  width,
  onResize,
  onOpenSettings,
  onOpenTimer,
}: SideNavProps) {
  const insets = useSafeAreaInsets();
  const uncompletedTaskCount = useUncompletedTaskCount();
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const shownWidth = dragWidth ?? width;
  const labels = sidebarShowsLabels(shownWidth);
  const widthRef = useRef(width);
  widthRef.current = width;
  const onResizeRef = useRef(onResize);
  onResizeRef.current = onResize;
  const unlockSelectionRef = useRef<() => void>(() => {});
  const edgeResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          unlockSelectionRef.current();
          unlockSelectionRef.current = lockWebTextSelection();
          setDragWidth(widthRef.current);
        },
        onPanResponderMove: (_, gesture) => setDragWidth(dragSidebarWidth(widthRef.current, gesture.dx)),
        onPanResponderRelease: (_, gesture) => {
          unlockSelectionRef.current();
          setDragWidth(null);
          onResizeRef.current?.(dragSidebarWidth(widthRef.current, gesture.dx));
        },
        onPanResponderTerminate: () => {
          unlockSelectionRef.current();
          setDragWidth(null);
        },
      }),
    [],
  );
  return (
    <View
      style={[
        sideStyles.wrap,
        { width: shownWidth },
        { paddingTop: insets.top + 14, paddingLeft: insets.left + 10, paddingBottom: insets.bottom + 14 },
      ]}
    >
      {labels && (
        <Text
          style={sideStyles.brand}
          numberOfLines={1}
        >
          Recupero
        </Text>
      )}
      {ITEMS.map(item => {
        const active = activeRoute === item.route;
        const showTaskBadge = item.route === 'Tasks' && uncompletedTaskCount > 0;
        return (
          <Pressable
            key={item.route}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
              sideStyles.item,
              !labels && sideStyles.itemRail,
              hovered && !active && sideStyles.itemHover,
              active && sideStyles.itemActive,
              pressed && styles.pressed,
            ]}
            onPress={() => {
              if (shouldOpenNavTab(active, onTabRoute)) onNavigate(item.route);
            }}
            accessibilityRole="button"
            accessibilityLabel={showTaskBadge ? `${item.label}, ${uncompletedTaskCount} uncompleted tasks` : item.label}
            // Hover tooltip on the web for the icon-only rail
            {...(!labels ? { title: item.label } : null)}
          >
            <View style={styles.iconWrap}>
              <Ionicons
                name={active ? item.icon : getOutlineIcon(item.icon)}
                size={21}
                color={active ? Colors.text.primary : Colors.text.muted}
              />
              {showTaskBadge && !labels && (
                <Badge
                  count={uncompletedTaskCount}
                  style={styles.badge}
                />
              )}
            </View>
            {labels && (
              <Text
                style={[sideStyles.label, active && styles.labelActive]}
                numberOfLines={1}
              >
                {item.label}
              </Text>
            )}
            {labels && showTaskBadge && <Badge count={uncompletedTaskCount} />}
          </Pressable>
        );
      })}
      <View style={sideStyles.bottomGroup}>
        {Platform.OS === 'web' && (
          <RunningTimerPill
            sidebar={labels ? 'full' : 'rail'}
            onPress={onOpenTimer}
          />
        )}
        {Platform.OS === 'web' && <UpdateReadyPill sidebar={labels ? 'full' : 'rail'} />}
        {Platform.OS === 'web' && (
          <ExtensionOutdatedNotice
            labels={labels}
            onPress={onOpenSettings}
          />
        )}
        <SidebarAccount
          labels={labels}
          onPress={onOpenSettings}
        />
      </View>
      {onResize && (
        <View
          {...edgeResponder.panHandlers}
          style={[sideStyles.edge, dragWidth != null && sideStyles.edgeDragging]}
          accessibilityLabel="Drag to resize the sidebar"
        />
      )}
    </View>
  );
}

const sideStyles = StyleSheet.create({
  bottomGroup: { marginTop: 'auto', gap: 8 },
  wrap: {
    position: 'relative',
    zIndex: 1,
    backgroundColor: Colors.bg.darker,
    borderRightWidth: 1,
    borderRightColor: Colors.bg.input,
    paddingRight: 10,
    gap: 4,
  },
  // Invisible strip over the right border; shows a line while dragging
  edge: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: -4,
    width: 8,
    zIndex: 2,
    ...(Platform.OS === 'web' ? ({ cursor: 'col-resize' } as object) : null),
  },
  edgeDragging: {
    borderRightWidth: 2,
    borderRightColor: Colors.text.muted,
    right: -1,
    width: 4,
  },
  brand: {
    color: Colors.text.primary,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
    paddingHorizontal: 10,
    paddingTop: 4,
    paddingBottom: 14,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 44,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  itemRail: {
    justifyContent: 'center',
    paddingHorizontal: 0,
  },
  itemHover: {
    backgroundColor: Colors.bg.card,
  },
  itemActive: {
    backgroundColor: Colors.bg.input,
  },
  label: {
    flex: 1,
    color: Colors.text.muted,
    fontSize: 14,
    fontWeight: '600',
  },
});

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    paddingTop: 0,
    backgroundColor: Colors.bg.primary,
  },
  bar: {
    flexDirection: 'row',
    backgroundColor: Colors.bg.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border.default,
    padding: 4,
    position: 'relative',
    overflow: 'hidden',
  },
  highlight: {
    position: 'absolute',
    top: BAR_PADDING,
    bottom: BAR_PADDING,
    left: BAR_PADDING,
    borderRadius: 10,
    backgroundColor: Colors.bg.input,
  },
  item: {
    flex: 1,
    minHeight: ITEM_MIN_HEIGHT,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    zIndex: 1,
  },
  pressed: {
    opacity: 0.72,
  },
  iconWrap: {
    position: 'relative',
    width: 28,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -7,
  },
  label: {
    color: Colors.text.faint,
    fontSize: 11,
    fontWeight: '600',
  },
  labelActive: {
    color: Colors.text.primary,
  },
});
