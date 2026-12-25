import React, { useEffect, useMemo, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { BackButton } from '../../components/back-button';
import { ColumnFlow } from '../../components/column-flow';
import { SafeAreaView } from '../../components/safe-area-view';
import { ScreenTitle } from '../../components/screen-title';
import { SidebarMenuButton } from '../../components/sidebar/sidebar-menu-button';
import { PATCH_NOTES } from '../../data/patch-notes';
import { usePatchNotesStore } from '../../store/patch-notes-store';
import { Colors } from '../../utils/colors';
import { filterPatchNotesForPlatform, findNewPatchNotes, patchNotesItemText } from '../../utils/patch-notes-utils';
import { PatchNotesDay } from './components/patch-notes-day';

/** What changed in the app, newest day first. Opened from the bottom of Settings. */
export function PatchNotesScreen() {
  const days = useMemo(() => filterPatchNotesForPlatform(PATCH_NOTES, Platform.OS === 'web'), []);
  // Snapshot at open so the NEW tags stay visible while reading; everything counts as seen on leaving.
  const [newTexts] = useState(() => findNewPatchNotes(days, usePatchNotesStore.getState().seen));
  useEffect(
    () => () => usePatchNotesStore.getState().markSeen(days.flatMap(day => day.items.map(patchNotesItemText))),
    [days],
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <BackButton />
        <ScreenTitle style={styles.headerTitle}>Patch notes</ScreenTitle>
        <SidebarMenuButton spot="end" />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <ColumnFlow
          gap={0}
          maxCols={3}
        >
          {days.map(day => (
            <PatchNotesDay
              key={day.date}
              day={day}
              newTexts={newTexts}
            />
          ))}
        </ColumnFlow>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  headerTitle: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 8 },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32 },
});
