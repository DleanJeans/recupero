import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useSettingsStore } from '../../../store/settings-store';
import { Colors } from '../../../utils/colors';
import { reopensScreens } from '../../../utils/start-screen-utils';
import { UpdateToggleRow } from './update-toggle-row';

export function UpdatesSection() {
  const showPill = useSettingsStore(s => s.showUpdatePill);
  const setShowPill = useSettingsStore(s => s.setShowUpdatePill);
  const openNotes = useSettingsStore(s => s.openPatchNotesAfterUpdate);
  const setOpenNotes = useSettingsStore(s => s.setOpenPatchNotesAfterUpdate);

  // The web build always shows its pill and never opens Patch notes on reload, so there is nothing to set there
  if (Platform.OS === 'web') return null;

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>UPDATES</Text>
      <UpdateToggleRow
        label="Update ready pill"
        hint="Shows a tap-to-restart pill at the bottom once an update is downloaded."
        value={showPill}
        onChange={setShowPill}
      />
      {/* Patch notes never open by themselves on iPhone for now (REC-197) */}
      {reopensScreens(Platform.OS) && (
        <UpdateToggleRow
          label="Patch notes after an update"
          hint="Opens Patch notes when the app restarts into a new version."
          value={openNotes}
          onChange={setOpenNotes}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 24, marginHorizontal: 16, gap: 8 },
  sectionTitle: {
    color: Colors.text.faint,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginLeft: 4,
  },
});
