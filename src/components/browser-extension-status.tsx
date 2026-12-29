import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useBrowserExtensionStore } from '../store/browser-extension-store';
import type { RootStackParamList } from '../types/navigation';
import { isExtensionOutdated } from '../utils/browser-extension-utils';
import { Colors } from '../utils/colors';
import { Button } from './button';
import { Text } from './text';

interface BrowserExtensionStatusProps {
  /** Show a button to Settings, where the extension is downloaded, while it isn't connected */
  showGetLink?: boolean;
}

/** Web: whether the Recupero browser extension answered in this tab. */
export function BrowserExtensionStatus({ showGetLink = true }: BrowserExtensionStatusProps) {
  const version = useBrowserExtensionStore(state => state.version);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const connected = version != null;
  const outdated = isExtensionOutdated(version);

  return (
    <View style={styles.box}>
      <View style={styles.row}>
        <Text
          style={styles.label}
          numberOfLines={2}
        >
          Browser extension on this computer
        </Text>
        <Text
          style={[styles.state, outdated ? styles.outdated : connected ? styles.connected : styles.missing]}
          numberOfLines={1}
        >
          {outdated ? 'Update needed' : connected ? 'Connected' : 'Not connected'}
        </Text>
      </View>
      {outdated && !showGetLink && (
        <Text style={styles.label}>Download it again above, reload it in the browser, then refresh this page.</Text>
      )}
      {!connected && showGetLink && (
        <Button
          size="sm"
          onPress={() => navigation.navigate('Settings', { tab: 'tracking' })}
        >
          Get the extension in Settings
        </Button>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: Colors.bg.input,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { color: Colors.text.secondary, fontSize: 13, flex: 1 },
  state: { fontSize: 13, flexShrink: 0, minWidth: 90, textAlign: 'right' },
  connected: { color: Colors.type.desirable },
  missing: { color: Colors.text.muted },
  outdated: { color: Colors.cooldown.yellow },
});
