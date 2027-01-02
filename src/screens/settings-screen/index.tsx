import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useLayoutEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AppUsage } from '../../../modules/app-usage';
import { BackButton } from '../../components/back-button';
import { SafeAreaView } from '../../components/safe-area-view';
import { ScreenTitle } from '../../components/screen-title';
import { SidebarMenuButton } from '../../components/sidebar/sidebar-menu-button';
import { wideContentStyle } from '../../components/wide-container';
import { SETTINGS_TABS } from '../../data/settings-tabs';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { useScreenUiStore } from '../../store/screen-ui-store';
import type { RootStackParamList, SettingsTab } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { AnimationsSection } from './components/animations-section';
import { AppLogMergeGap } from './components/app-log-merge-gap';
import { AppVersionSection } from './components/app-version-section';
import { BrowserExtensionSection } from './components/browser-extension-section';
import { ChatsProjectsLink } from './components/chats-projects-link';
import { CloudSyncSection } from './components/cloud-sync-section';
import { DataTransferSection } from './components/data-transfer-section';
import { DateFormatPicker } from './components/date-format-picker';
import { DayCutoffPicker } from './components/day-cutoff-picker';
import { DeadlockSection } from './components/deadlock-section';
import { MoneyRewardsSection } from './components/money-rewards-section';
import { PatchNotesButton } from './components/patch-notes-button';
import { PrivateBehaviorSection } from './components/private-behavior-section';
import { ScreenSettingsLinks } from './components/screen-settings-links';
import { SettingsTabs } from './components/settings-tabs';
import { StartScreenPicker } from './components/start-screen-picker';
import { TimeFormatPicker } from './components/time-format-picker';
import { UpdatesSection } from './components/updates-section';
import { WakeBonusSection } from './components/wake-bonus-section';

/** Each tab's sections. Landscape shows the two halves side by side, portrait one after the other. */
const TAB_SECTIONS: Record<SettingsTab, { left: React.ReactNode; right: React.ReactNode }> = {
  general: {
    left: (
      <>
        <CloudSyncSection />
        <StartScreenPicker />
        <TimeFormatPicker />
        <DateFormatPicker />
        <DayCutoffPicker />
      </>
    ),
    right: (
      <>
        <PrivateBehaviorSection />
        <ScreenSettingsLinks />
      </>
    ),
  },
  xp: {
    left: (
      <>
        <MoneyRewardsSection />
        <WakeBonusSection />
      </>
    ),
    right: <AnimationsSection />,
  },
  tracking: {
    left: (
      <>
        <AppLogMergeGap />
        <BrowserExtensionSection />
      </>
    ),
    right: (
      <>
        <DeadlockSection />
        <ChatsProjectsLink />
      </>
    ),
  },
  app: {
    left: (
      <>
        <DataTransferSection />
        <UpdatesSection />
      </>
    ),
    right: (
      <>
        <AppVersionSection />
        <PatchNotesButton />
      </>
    ),
  },
};

export function SettingsScreen() {
  const { params } = useRoute<RouteProp<RootStackParamList, 'Settings'>>();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const tab = useScreenUiStore(state => state.settingsTab);
  const setTab = useScreenUiStore(state => state.setSettingsTab);
  const wide = useIsWide();
  const landscape = useIsLandscape();

  // Opened for one tab, e.g. from a patch note. The web address can hold anything, so only known tabs count.
  useLayoutEffect(() => {
    if (SETTINGS_TABS.some(item => item.id === params?.tab)) setTab(params?.tab as SettingsTab);
  }, [params, setTab]);

  const { left, right } = TAB_SECTIONS[tab];

  return (
    <SafeAreaView style={styles.container}>
      <View style={wideContentStyle(wide, undefined, landscape)}>
        <View style={styles.header}>
          <BackButton />
          <ScreenTitle style={styles.headerTitle}>Settings</ScreenTitle>
          <SidebarMenuButton spot="end" />
        </View>
        <SettingsTabs
          active={tab}
          onChange={next => {
            setTab(next);
            // Opened on one tab: keep its params in step, or a reload would jump back there
            if (params?.tab) navigation.setParams({ tab: next });
          }}
        />
      </View>

      <ScrollView
        // Each tab opens at its top
        key={tab}
        contentContainerStyle={[styles.content, wideContentStyle(wide, undefined, landscape)]}
        keyboardShouldPersistTaps="handled"
      >
        {landscape ? (
          // Wide windows: sections in two columns so rows stay a readable width
          <View style={styles.columns}>
            <View style={styles.column}>{left}</View>
            <View style={styles.column}>{right}</View>
          </View>
        ) : (
          <>
            {left}
            {right}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  headerTitle: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingBottom: 8,
  },
  content: { paddingBottom: 32 },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  column: { flex: 1, flexBasis: 0, minWidth: 0 },
});
