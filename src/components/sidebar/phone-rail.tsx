import React, { useCallback, useMemo } from 'react';
import { PanResponder, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getSidebarScreen, type SidebarScreen } from '../../data/sidebar-screens';
import { useKeptScroll } from '../../hooks/use-kept-scroll';
import { useSidebarLayout } from '../../hooks/use-sidebar-layout';
import { useSidebarStore } from '../../store/sidebar-store';
import { useSidebarUiStore } from '../../store/sidebar-ui-store';
import { Colors } from '../../utils/colors';
import { RunningTimerPill } from '../running-timer-pill';
import { AllScreensButton } from './all-screens-button';
import { PhoneRailItem } from './phone-rail-item';

const SWIPE_PX = 14;

interface PhoneRailProps {
  activeId: string | undefined;
  width: number;
  onOpen: (screen: SidebarScreen) => void;
  /** The running timers at the top open the Timer. */
  onOpenTimer: () => void;
  /** Slid in over the page with ☰: icons only, and opening the full list is remembered. */
  popOut?: boolean;
}

/** A slim rail of the user's screens with All screens at the bottom: beside the page with Always show on, else what ☰ opens. */
export function PhoneRail({ activeId, width, onOpen, onOpenTimer, popOut = false }: PhoneRailProps) {
  const insets = useSafeAreaInsets();
  const { sections } = useSidebarLayout();
  const side = useSidebarStore(state => state.side);
  const showNames = useSidebarStore(state => state.showNames);
  const setPhoneView = useSidebarStore(state => state.setPhoneView);
  const liveValues = useSidebarStore(state => state.liveValues);
  const openPanel = useSidebarUiStore(state => state.openPanel);

  const keptScroll = useKeptScroll('phone-rail');
  const showName = !popOut && showNames;

  const expand = useCallback(() => {
    if (popOut) setPhoneView('all');
    openPanel('all');
  }, [popOut, setPhoneView, openPanel]);

  // Swiping the rail towards the page pulls All screens out
  const swipe = useMemo(() => {
    const towardsPage = (dx: number) => (side === 'left' ? dx : -dx);
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) => towardsPage(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 2,
      onPanResponderGrant: expand,
    });
  }, [side, expand]);

  return (
    <View
      style={[
        styles.rail,
        side === 'left' ? styles.left : styles.right,
        popOut && (side === 'left' ? styles.popLeft : styles.popRight),
        { width, paddingTop: insets.top + 6, paddingBottom: insets.bottom + 6 },
      ]}
      {...swipe.panHandlers}
    >
      <RunningTimerPill
        sidebar="rail"
        onPress={onOpenTimer}
      />
      <ScrollView
        {...keptScroll}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {sections
          .filter(section => section.items.length > 0)
          .map((section, index) => (
            <View
              key={section.id}
              style={styles.content}
            >
              {index > 0 && <View style={styles.separator} />}
              {section.items.map(id => {
                const screen = getSidebarScreen(id);
                if (!screen) return null;
                const live = liveValues && screen.liveOnRail === true;
                return (
                  <PhoneRailItem
                    key={`${id}:${live}`}
                    id={id}
                    icon={screen.icon}
                    label={screen.railLabel ?? screen.label}
                    name={screen.label}
                    active={id === activeId}
                    showName={showName}
                    live={live}
                    onPress={() => onOpen(screen)}
                    onLongPress={() => openPanel('edit')}
                  />
                );
              })}
            </View>
          ))}
      </ScrollView>
      <View style={styles.separator} />
      <AllScreensButton
        showName={showName}
        onPress={expand}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  rail: { backgroundColor: Colors.bg.darker, alignItems: 'center', borderColor: Colors.bg.input },
  left: { borderRightWidth: StyleSheet.hairlineWidth },
  right: { borderLeftWidth: StyleSheet.hairlineWidth },
  popLeft: { flex: 1, borderTopRightRadius: 18, borderBottomRightRadius: 18 },
  popRight: { flex: 1, borderTopLeftRadius: 18, borderBottomLeftRadius: 18 },
  scroll: { flex: 1, alignSelf: 'stretch' },
  content: { alignItems: 'center' },
  separator: { width: 28, height: 1, marginVertical: 5, backgroundColor: Colors.border.default },
});
