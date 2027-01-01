import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getSidebarScreen, type SidebarScreen } from '../../data/sidebar-screens';
import { useKeptScroll } from '../../hooks/use-kept-scroll';
import { useSidebarLayout } from '../../hooks/use-sidebar-layout';
import { useSidebarStore } from '../../store/sidebar-store';
import { useSidebarUiStore } from '../../store/sidebar-ui-store';
import type { SettingsTab } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { dragSidebarWidth, sidebarShowsLabels } from '../../utils/nav-layout-utils';
import { lockWebTextSelection } from '../../utils/web-text-selection';
import { Button } from '../button';
import { ExtensionOutdatedNotice } from '../extension-outdated-notice';
import { RunningTimerPill } from '../running-timer-pill';
import { SidebarAccount } from '../sidebar-account';
import { Text } from '../text';
import { UpdateReadyPill } from '../update-ready-pill';
import { SideNavItem } from './side-nav-item';
import { SidebarEditor } from './sidebar-editor';
import { SidebarHeaderButton } from './sidebar-header-button';

interface SideNavProps {
  activeId: string | undefined;
  onOpen: (screen: SidebarScreen) => void;
  width: number;
  /** Makes the right edge draggable; called with the width where the drag ended. */
  onResize?: (width: number) => void;
  /** The account row at the bottom opens Settings › Cloud sync */
  onOpenSettings: (tab: SettingsTab) => void;
  /** The running timer pill in the sidebar opens the Timer */
  onOpenTimer: () => void;
}

/** The user's screens as a column on the left, for wide and landscape windows (see nav-layout-utils). */
export function SideNav({ activeId, onOpen, width, onResize, onOpenSettings, onOpenTimer }: SideNavProps) {
  const insets = useSafeAreaInsets();
  const { sections } = useSidebarLayout();
  const live = useSidebarStore(state => state.liveValues);
  const reset = useSidebarStore(state => state.reset);
  const openPanel = useSidebarUiStore(state => state.openPanel);
  const editing = useSidebarUiStore(state => state.editingSidebar);
  const setEditing = useSidebarUiStore(state => state.setEditingSidebar);
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const shownWidth = dragWidth ?? width;
  const labels = sidebarShowsLabels(shownWidth);
  const keptScroll = useKeptScroll('side-nav');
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
  const wrapStyle = [
    styles.wrap,
    { width: shownWidth },
    { paddingTop: insets.top + 12, paddingLeft: insets.left + 10, paddingBottom: insets.bottom + 12 },
  ];

  if (editing) {
    return (
      <View style={wrapStyle}>
        <View style={styles.header}>
          <Text
            style={styles.brand}
            numberOfLines={1}
          >
            Customize
          </Text>
          <Button
            size="sm"
            onPress={reset}
          >
            Reset
          </Button>
        </View>
        <SidebarEditor contentStyle={styles.editor} />
        <Button
          variant="primary"
          size="sm"
          onPress={() => setEditing(false)}
        >
          Done
        </Button>
      </View>
    );
  }

  // The web has All screens and Customize as icons at the top; touch screens keep the named rows at the bottom
  const topButtons = Platform.OS === 'web';

  return (
    <View style={wrapStyle}>
      {(labels || topButtons) && (
        <View style={[styles.header, styles.titleRow, !labels && styles.headerRail]}>
          {labels && (
            <Text
              style={styles.brand}
              numberOfLines={1}
            >
              Recupero
            </Text>
          )}
          {topButtons && (
            <View style={labels ? styles.buttons : undefined}>
              <SidebarHeaderButton
                icon="apps"
                label="All screens"
                rail={!labels}
                onPress={() => openPanel('all')}
              />
              <SidebarHeaderButton
                icon="options"
                label="Customize"
                rail={!labels}
                onPress={() => setEditing(true)}
              />
            </View>
          )}
        </View>
      )}
      <RunningTimerPill
        sidebar={labels ? 'full' : 'rail'}
        onPress={onOpenTimer}
      />
      <ScrollView
        {...keptScroll}
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {sections
          .filter(section => section.items.length > 0)
          .map((section, index) => (
            <View key={section.id}>
              {labels ? (
                <Text
                  style={styles.section}
                  numberOfLines={1}
                >
                  {section.name}
                </Text>
              ) : (
                index > 0 && <View style={styles.separator} />
              )}
              {section.items.map(id => {
                const screen = getSidebarScreen(id);
                return (
                  screen && (
                    <SideNavItem
                      key={`${id}:${live}`}
                      id={id}
                      icon={screen.icon}
                      label={screen.label}
                      active={id === activeId}
                      labels={labels}
                      live={live}
                      onPress={() => onOpen(screen)}
                    />
                  )
                );
              })}
            </View>
          ))}
      </ScrollView>
      <View style={styles.bottomGroup}>
        {Platform.OS === 'web' && (
          <>
            <UpdateReadyPill sidebar={labels ? 'full' : 'rail'} />
            <ExtensionOutdatedNotice
              labels={labels}
              onPress={() => onOpenSettings('tracking')}
            />
          </>
        )}
        {!topButtons && (
          <View>
            <SideNavItem
              icon="apps"
              label="All screens"
              labels={labels}
              onPress={() => openPanel('all')}
            />
            <SideNavItem
              icon="options"
              label="Customize"
              labels={labels}
              onPress={() => setEditing(true)}
            />
          </View>
        )}
        <SidebarAccount
          labels={labels}
          onPress={() => onOpenSettings('general')}
        />
      </View>
      {onResize && (
        <View
          {...edgeResponder.panHandlers}
          style={[styles.edge, dragWidth != null && styles.edgeDragging]}
          accessibilityLabel="Drag to resize the sidebar"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
    zIndex: 1,
    backgroundColor: Colors.bg.darker,
    borderRightWidth: 1,
    borderRightColor: Colors.bg.input,
    paddingRight: 10,
  },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 36, paddingLeft: 10, gap: 8 },
  // Above the screens list, so a tooltip isn't covered by it
  titleRow: { zIndex: 3, gap: 4, paddingLeft: 8 },
  headerRail: { justifyContent: 'center', paddingLeft: 0 },
  buttons: { flexDirection: 'row' },
  brand: { flex: 1, color: Colors.text.primary, fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  scroll: { flex: 1 },
  editor: { paddingBottom: 12 },
  section: {
    color: Colors.text.faint,
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 3,
  },
  separator: { height: 1, marginVertical: 5, marginHorizontal: 8, backgroundColor: Colors.border.default },
  bottomGroup: { gap: 6, paddingTop: 6 },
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
});
