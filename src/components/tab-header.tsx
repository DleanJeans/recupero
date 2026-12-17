import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useNavLayout } from '../hooks/use-nav-layout';
import { useSyncIndicator } from '../hooks/use-sync-indicator';
import { useSettingsStore } from '../store/settings-store';
import { MoneyBalance } from './money-balance';
import { ScreenTitle } from './screen-title';
import { SyncIndicatorButton } from './sync-indicator';
import { TabHeaderMenu } from './tab-header-menu';

interface TabHeaderProps {
  title: string;
  /** Replaces the title text, e.g. Routines shows its Behaviors / Timeline tabs here. `title` stays as its label. */
  titleContent?: React.ReactNode;
  /** Screen-specific icon buttons, shown before the menu. */
  actions?: React.ReactNode;
  /** Centred in the header between the title and the actions, e.g. the Routines search field on wide windows. */
  center?: React.ReactNode;
  /** Sits in the sync cloud's spot while nothing is syncing (the cloud takes it back while it syncs or fails). */
  idle?: React.ReactNode;
}

/** Shared header of the five bottom-nav tabs: title, optional actions, balance and the "..." menu in the same spot. */
export function TabHeader({ title, titleContent, actions, center, idle }: TabHeaderProps) {
  // Sync shows in the header's balance (or on its own when the balance is off); with a sidebar or rail it
  // shows on the sidebar's account row instead
  const { indicator } = useSyncIndicator();
  const sync = useNavLayout() === 'bottom' ? indicator : 'hidden';
  const moneyRewardsEnabled = useSettingsStore(state => state.moneyRewardsEnabled);
  const balance =
    moneyRewardsEnabled || sync === 'hidden' ? <MoneyBalance sync={sync} /> : <SyncIndicatorButton indicator={sync} />;
  // With the balance shown it carries the cloud, so the idle item simply sits before it
  const idleItem = moneyRewardsEnabled || sync === 'hidden' ? idle : null;
  if (center) {
    // Equal-width sides keep the centre item in the middle of the header
    return (
      <View style={styles.header}>
        <View style={styles.side}>
          <View
            style={styles.titleContent}
            accessibilityLabel={title}
          >
            {titleContent ?? <ScreenTitle style={styles.title}>{title}</ScreenTitle>}
          </View>
        </View>
        <View style={styles.center}>{center}</View>
        <View style={[styles.side, styles.sideEnd]}>
          {actions}
          {idleItem}
          {balance}
          <TabHeaderMenu />
        </View>
      </View>
    );
  }
  return (
    <View style={styles.header}>
      {titleContent ? (
        <View
          style={styles.titleContent}
          accessibilityLabel={title}
        >
          {titleContent}
        </View>
      ) : (
        <ScreenTitle style={styles.title}>{title}</ScreenTitle>
      )}
      {actions}
      {idleItem}
      {balance}
      <TabHeaderMenu />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    paddingRight: 8,
    paddingTop: 8,
    paddingBottom: 8,
    gap: 6,
  },
  side: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    // Never squeeze the title or actions; the centre item shrinks instead (web flex min-width)
    ...(Platform.OS === 'web' ? ({ minWidth: 'auto', flexShrink: 0 } as object) : null),
  },
  sideEnd: {
    justifyContent: 'flex-end',
  },
  center: {
    width: 420,
    flexShrink: 1,
    minWidth: 200,
    marginHorizontal: 12,
  },
  titleContent: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    flex: 1,
    fontSize: 26,
    paddingHorizontal: 0,
  },
});
