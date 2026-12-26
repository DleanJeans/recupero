import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import { useTimerOverlayChoice } from '../../../hooks/use-timer-overlay-choice';
import { Colors } from '../../../utils/colors';
import { hasTimerOverlay, openTimerOverlaySettings } from '../../../utils/launch-app';

/** Turns the timer that floats over other apps on or off. Dismissing it turns this off (REC-78). */
export function FloatingTimerSection() {
  const { hidden, allowed, setShown } = useTimerOverlayChoice();
  if (hidden == null && !(Platform.OS === 'android' && hasTimerOverlay())) return null;
  const shown = hidden === false;

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>FLOATING TIMER</Text>
      {hidden == null ? (
        <View style={styles.card}>
          <Text style={styles.hint}>Install the latest APK to turn the floating timer on or off here.</Text>
        </View>
      ) : (
        <Pressable
          style={({ pressed }) => [styles.card, styles.row, pressed && { opacity: 0.7 }]}
          onPress={() => setShown(!shown)}
          accessibilityRole="switch"
          accessibilityLabel="Show over other apps"
          accessibilityState={{ checked: shown }}
        >
          <View style={styles.labels}>
            <Text style={styles.label}>Show over other apps</Text>
            <Text style={styles.hint}>
              {shown
                ? 'Timers that track an app or fill a need float on top of the app you are using.'
                : 'Hidden in every app. Turn on to bring it back.'}
            </Text>
          </View>
          <View style={[styles.toggle, shown && styles.toggleOn]}>
            <View style={[styles.thumb, shown && styles.thumbOn]} />
          </View>
        </Pressable>
      )}
      {shown && !allowed && (
        <View style={[styles.card, styles.allow]}>
          <Text style={styles.hint}>Allow "Display over other apps" for Recupero, or the timer can't show.</Text>
          <Button
            size="sm"
            onPress={openTimerOverlaySettings}
          >
            Allow overlay
          </Button>
        </View>
      )}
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
  card: { backgroundColor: Colors.bg.card, borderRadius: 8, padding: 12 },
  row: { flexDirection: 'row', alignItems: 'center' },
  allow: { marginTop: 8, gap: 8 },
  labels: { flex: 1, gap: 2, marginRight: 12 },
  label: { color: Colors.text.secondary, fontSize: 15 },
  hint: { color: Colors.text.muted, fontSize: 12 },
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
