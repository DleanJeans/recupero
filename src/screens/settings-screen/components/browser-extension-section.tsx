import React from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { BrowserExtensionStatus } from '../../../components/browser-extension-status';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import { EXTENSION_DOWNLOADS } from '../../../utils/browser-extension-utils';
import { Colors } from '../../../utils/colors';

/** Web only: download the browser extension that logs time on websites to tracked behaviors. */
export function BrowserExtensionSection() {
  if (Platform.OS !== 'web') return null;
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>BROWSER EXTENSION</Text>
      <View style={styles.card}>
        <Text style={styles.body}>
          Track time on websites from this computer. Behaviors with the Website tile on under "Auto-track" get logs for
          it.
        </Text>
        <View style={styles.buttons}>
          <Button
            variant="primary"
            size="sm"
            onPress={() => Linking.openURL(EXTENSION_DOWNLOADS.chrome)}
          >
            Download for Chrome
          </Button>
          <Button
            size="sm"
            onPress={() => Linking.openURL(EXTENSION_DOWNLOADS.firefox)}
          >
            Download for Firefox
          </Button>
        </View>
        <Text style={styles.note}>
          Chrome, Edge or Brave: unzip, open chrome://extensions, turn on Developer mode, then Load unpacked and pick
          the folder. Firefox: open about:debugging, This Firefox, Load Temporary Add-on, and pick manifest.json. Then
          reload this page. Firefox removes the extension when it closes, along with time it hasn't sent yet. Updating?
          Replace the folder, reload the extension, then refresh this page.
        </Text>
        <BrowserExtensionStatus showGetLink={false} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 24, marginHorizontal: 16 },
  sectionTitle: {
    color: Colors.text.faint,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginLeft: 4,
  },
  card: { backgroundColor: Colors.bg.card, borderRadius: 8, padding: 14, gap: 10 },
  body: { color: Colors.text.secondary, fontSize: 14 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  note: { color: Colors.text.muted, fontSize: 12 },
});
