import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { BackButton } from '../../components/back-button';
import { SafeAreaView } from '../../components/safe-area-view';
import { ScreenTitle } from '../../components/screen-title';
import { SidebarMenuButton } from '../../components/sidebar/sidebar-menu-button';
import { wideContentStyle } from '../../components/wide-container';
import { useIsLandscape, useIsWide, useMeasuredWidth } from '../../hooks/use-wide-layout';
import { Colors } from '../../utils/colors';
import { AppLogMergeGap } from './components/app-log-merge-gap';
import { AppVersionSection } from './components/app-version-section';
import { AwayAnimationSection } from './components/away-animation-section';
import { BrowserExtensionSection } from './components/browser-extension-section';
import { CloudSyncSection } from './components/cloud-sync-section';
import { CookBatchSection } from './components/cook-batch-section';
import { DataTransferSection } from './components/data-transfer-section';
import { DayCutoffPicker } from './components/day-cutoff-picker';
import { DeadlockSection } from './components/deadlock-section';
import { FloatingTimerSection } from './components/floating-timer-section';
import { JournalSection } from './components/journal-section';
import { LevelUpPreviewSection } from './components/level-up-preview-section';
import { MoneyRewardsSection } from './components/money-rewards-section';
import { NeedFillPreviewSection } from './components/need-fill-preview-section';
import { PatchNotesButton } from './components/patch-notes-button';
import { PrivateBehaviorSection } from './components/private-behavior-section';
import { ReadingTestSection } from './components/reading-test-section';
import { ReminderToastSection } from './components/reminder-toast-section';
import { ShoppingDefaultsSection } from './components/shopping-defaults-section';
import { ShoppingTimerAppSection } from './components/shopping-timer-app-section';
import { TimeFormatPicker } from './components/time-format-picker';
import { UpdatesSection } from './components/updates-section';
import { WakeBonusSection } from './components/wake-bonus-section';

export function SettingsScreen() {
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const [width, onLayout] = useMeasuredWidth();
  const twoColumns = landscape;
  const left = (
    <>
      <CloudSyncSection />
      <TimeFormatPicker />
      <DayCutoffPicker />
      <AppLogMergeGap />
      <BrowserExtensionSection />
      <MoneyRewardsSection />
      <WakeBonusSection />
      <ReminderToastSection />
      <AwayAnimationSection />
      <NeedFillPreviewSection />
      <LevelUpPreviewSection />
    </>
  );
  const right = (
    <>
      <CookBatchSection />
      <ShoppingTimerAppSection />
      <FloatingTimerSection />
      <ShoppingDefaultsSection />
      <DeadlockSection />
      <JournalSection />
      <PrivateBehaviorSection />
      <ReadingTestSection />
      <DataTransferSection />
      <UpdatesSection />
      <AppVersionSection />
      <PatchNotesButton />
    </>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={[styles.header, wideContentStyle(wide, undefined, landscape)]}>
        <BackButton />
        <ScreenTitle style={styles.headerTitle}>Settings</ScreenTitle>
        <SidebarMenuButton spot="end" />
      </View>

      <ScrollView
        onLayout={onLayout}
        contentContainerStyle={[styles.content, wideContentStyle(wide, undefined, landscape)]}
        keyboardShouldPersistTaps="handled"
      >
        {twoColumns ? (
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
