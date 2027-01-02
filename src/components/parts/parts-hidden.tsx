import React from 'react';
import { StyleSheet } from 'react-native';
import { Colors } from '../../utils/colors';
import { CueScreenHeader } from '../cues/cue-screen-header';
import { SafeAreaView } from '../safe-area-view';
import { Text } from '../text';

/** Stands in for every Parts screen while private behaviors are hidden, as the journal does. */
export function PartsHidden() {
  return (
    <SafeAreaView style={styles.container}>
      <CueScreenHeader
        title="Parts"
        showBalance={false}
      />
      <Text style={styles.text}>
        Your parts are hidden while Hide private behaviors is on. Turn it off in Settings to see them.
      </Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  text: { color: Colors.text.muted, fontSize: 14, lineHeight: 20, padding: 20 },
});
