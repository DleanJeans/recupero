import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Modal, PanResponder, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getSidebarScreen, type SidebarScreen } from '../../data/sidebar-screens';
import { useKeptScroll } from '../../hooks/use-kept-scroll';
import { useSidebarLayout } from '../../hooks/use-sidebar-layout';
import { useIsWide } from '../../hooks/use-wide-layout';
import { useSidebarStore } from '../../store/sidebar-store';
import { useSidebarUiStore } from '../../store/sidebar-ui-store';
import { Colors } from '../../utils/colors';
import { Button } from '../button';
import { Text } from '../text';
import { CheckUpdateRow } from './check-update-row';
import { SidebarEditor } from './sidebar-editor';
import { SidebarTile } from './sidebar-tile';

const PANEL_WIDTH = 352;
const SLIDE_MS = 200;
const SWIPE_PX = 14;

interface SidebarPanelProps {
  activeId: string | undefined;
  onOpen: (screen: SidebarScreen) => void;
}

/** Slides over the page from the sidebar's side: every screen with its live value, or Customize. */
export function SidebarPanel({ activeId, onOpen }: SidebarPanelProps) {
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const { sections, hidden } = useSidebarLayout();
  const phoneSide = useSidebarStore(state => state.side);
  const live = useSidebarStore(state => state.liveValues);
  const reset = useSidebarStore(state => state.reset);
  const panel = useSidebarUiStore(state => state.panel);
  const openPanel = useSidebarUiStore(state => state.openPanel);
  const closePanel = useSidebarUiStore(state => state.closePanel);
  const setSidebarOpen = useSidebarStore(state => state.setOpen);
  const setEditingSidebar = useSidebarUiStore(state => state.setEditingSidebar);
  const side = wide ? 'left' : phoneSide;
  const editing = panel === 'edit';
  const open = panel !== 'closed';

  const keptScroll = useKeptScroll('all-screens');

  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!open) return;
    slide.setValue(0);
    Animated.timing(slide, {
      toValue: 1,
      duration: SLIDE_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [open, slide]);

  const latest = useRef({ side, closePanel });
  latest.current = { side, closePanel };
  const swipe = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) => {
        const back = latest.current.side === 'left' ? -dx : dx;
        return back > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 2;
      },
      onPanResponderGrant: () => latest.current.closePanel(),
    }),
  ).current;

  const customize = () => {
    // Beside a wide page the sidebar itself turns into the editor
    if (wide) {
      closePanel();
      setSidebarOpen(true);
      setEditingSidebar(true);
    } else openPanel('edit');
  };

  const tiles = (ids: string[]) => (
    <View style={styles.tiles}>
      {ids.map(id => {
        const screen = getSidebarScreen(id);
        return (
          screen && (
            <SidebarTile
              key={`${id}:${live}`}
              screen={screen}
              active={id === activeId}
              live={live}
              onPress={() => onOpen(screen)}
            />
          )
        );
      })}
      {/* Keeps a lone last tile at half width */}
      {ids.length % 2 === 1 && <View style={styles.tileGap} />}
    </View>
  );

  const header = (
    <View style={styles.header}>
      <Text
        style={styles.title}
        numberOfLines={1}
      >
        {editing ? 'Customize' : 'All screens'}
      </Text>
      {editing && (
        <Button
          size="sm"
          onPress={reset}
        >
          Reset
        </Button>
      )}
      <Button
        size="sm"
        variant={editing ? 'primary' : 'secondary'}
        onPress={editing ? closePanel : customize}
      >
        {editing ? 'Done' : 'Customize'}
      </Button>
    </View>
  );
  const padding = { paddingTop: 10, paddingBottom: insets.bottom + 20 };

  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={closePanel}
    >
      <View style={[styles.overlay, side === 'right' && styles.overlayRight]}>
        <Pressable
          style={[StyleSheet.absoluteFill, styles.backdrop]}
          onPress={closePanel}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />
        <Animated.View
          style={[
            styles.panel,
            side === 'left' ? styles.panelLeft : styles.panelRight,
            {
              paddingTop: insets.top + 10,
              transform: [
                {
                  translateX: slide.interpolate({
                    inputRange: [0, 1],
                    outputRange: [side === 'left' ? -PANEL_WIDTH : PANEL_WIDTH, 0],
                  }),
                },
              ],
            },
          ]}
          {...swipe.panHandlers}
        >
          {header}
          {editing ? (
            <SidebarEditor
              phoneOptions
              contentStyle={padding}
            />
          ) : (
            <ScrollView
              {...keptScroll}
              contentContainerStyle={padding}
              showsVerticalScrollIndicator={false}
            >
              {sections
                .filter(section => section.items.length > 0)
                .map(section => (
                  <View key={section.id}>
                    <Text style={styles.section}>{section.name}</Text>
                    {tiles(section.items)}
                  </View>
                ))}
              {hidden.length > 0 && (
                <>
                  <Text style={styles.section}>More screens</Text>
                  {tiles(hidden)}
                </>
              )}
              <CheckUpdateRow />
            </ScrollView>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, flexDirection: 'row' },
  overlayRight: { justifyContent: 'flex-end' },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.6)' },
  panel: { width: PANEL_WIDTH, maxWidth: '88%', backgroundColor: Colors.bg.darker, paddingHorizontal: 12 },
  panelLeft: { borderTopRightRadius: 22, borderBottomRightRadius: 22 },
  panelRight: { borderTopLeftRadius: 22, borderBottomLeftRadius: 22 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4, minHeight: 44 },
  title: { flex: 1, color: Colors.text.primary, fontSize: 21, fontWeight: '700' },
  section: {
    color: Colors.text.muted,
    fontSize: 13,
    fontWeight: '700',
    paddingHorizontal: 4,
    paddingTop: 12,
    paddingBottom: 6,
  },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tileGap: { flexBasis: '45%', flexGrow: 1 },
});
