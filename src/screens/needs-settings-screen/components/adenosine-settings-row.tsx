import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useAdenosineStore } from '../../../store/adenosine-store';
import { Colors } from '../../../utils/colors';

/** Turns the Adenosine (sleep pressure) bar on or off. */
export function AdenosineSettingsRow() {
  const enabled = useAdenosineStore(state => state.enabled);
  const maxHours = useAdenosineStore(state => state.maxHours);
  const update = useAdenosineStore(state => state.update);

  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={() => update({ enabled: !enabled })}
      accessibilityRole="switch"
      accessibilityState={{ checked: enabled }}
    >
      <Text style={styles.emoji}>🥱</Text>
      <View style={styles.labels}>
        <Text style={styles.label}>Adenosine</Text>
        <Text style={styles.hint}>
          Sleep pressure in hours: builds while awake, sleep clears it · red at {maxHours}h
        </Text>
      </View>
      <View style={[styles.toggle, enabled && styles.toggleOn]}>
        <View style={[styles.thumb, enabled && styles.thumbOn]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border.default,
  },
  pressed: { opacity: 0.7 },
  emoji: { fontSize: 18, width: 24, textAlign: 'center' },
  labels: { flex: 1, gap: 2 },
  label: { color: Colors.text.secondary, fontSize: 15 },
  hint: { color: Colors.text.faint, fontSize: 12 },
  toggle: {
    width: 44,
    height: 26,
    borderRadius: 13,
    backgroundColor: Colors.bg.elevated,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  toggleOn: { backgroundColor: Colors.status.success },
  thumb: { width: 22, height: 22, borderRadius: 11, backgroundColor: Colors.text.muted },
  thumbOn: { backgroundColor: Colors.text.primary, alignSelf: 'flex-end' },
});
