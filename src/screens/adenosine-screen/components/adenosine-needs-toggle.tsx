import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useAdenosineStore } from '../../../store/adenosine-store';
import { Colors } from '../../../utils/colors';
import { ToggleRow } from './toggle-row';

/** Whether the Adenosine bar shows in Needs. The one setting here that leaves the graph alone. */
export function AdenosineNeedsToggle() {
  const enabled = useAdenosineStore(state => state.enabled);
  const update = useAdenosineStore(state => state.update);
  return (
    <View style={styles.card}>
      <ToggleRow
        label="Show the bar in Needs"
        value={enabled}
        onChange={value => update({ enabled: value })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
});
