import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useSettingsStore } from '../../../store/settings-store';
import { Colors } from '../../../utils/colors';
import { UpdateToggleRow } from './update-toggle-row';

export function UpdatesSection() {
  const applyOnNextLaunch = useSettingsStore(s => s.applyUpdatesOnNextLaunch);
  const setApplyOnNextLaunch = useSettingsStore(s => s.setApplyUpdatesOnNextLaunch);
  const showPill = useSettingsStore(s => s.showUpdatePill);
  const setShowPill = useSettingsStore(s => s.setShowUpdatePill);

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>UPDATES</Text>
      <UpdateToggleRow
        label="Apply on next launch"
        hint="Check for update downloads without restarting the app."
        value={applyOnNextLaunch}
        onChange={setApplyOnNextLaunch}
      />
      {Platform.OS !== 'web' && (
        <UpdateToggleRow
          label="Update ready pill"
          hint="Shows a tap-to-restart pill at the bottom once an update is downloaded."
          value={showPill}
          onChange={setShowPill}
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
