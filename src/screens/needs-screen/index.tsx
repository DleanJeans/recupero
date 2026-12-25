import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { NeedsPanel } from '../../components/needs/needs-panel';
import { SafeAreaView } from '../../components/safe-area-view';
import { TabHeader } from '../../components/tab-header';
import { wideContentStyle } from '../../components/wide-container';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { Colors } from '../../utils/colors';
import { NARROW_CONTENT_MAX } from '../../utils/wide-layout-utils';

/** Every need's level, with sort, History and settings. */
export function NeedsScreen() {
  const wide = useIsWide();
  const landscape = useIsLandscape();
  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right', 'bottom']}
    >
      <TabHeader title="Needs" />
      <ScrollView contentContainerStyle={[styles.content, wideContentStyle(wide, NARROW_CONTENT_MAX, landscape)]}>
        <NeedsPanel title="Right now" />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  // Room for the timer pills floating at the bottom
  content: { paddingHorizontal: 16, paddingBottom: 72 },
});
