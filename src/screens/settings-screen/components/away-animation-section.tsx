import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { StepSlider } from '../../../components/step-slider';
import { Text } from '../../../components/text';
import { showAwayPreview } from '../../../hooks/use-away-report';
import { useAwayStore } from '../../../store/away-store';
import { useSettingsStore } from '../../../store/settings-store';
import { formatAwayAnimationSeconds, roundAwayAnimationSeconds } from '../../../utils/away-report-utils';
import { Colors } from '../../../utils/colors';

/** Speed of the "While you were away" dialog's pops and bar drains, from instant to 1 s. */
export function AwayAnimationSection() {
  const popSeconds = useSettingsStore(s => s.awayPopSeconds);
  const setPopSeconds = useSettingsStore(s => s.setAwayPopSeconds);
  const barSeconds = useSettingsStore(s => s.awayBarSeconds);
  const setBarSeconds = useSettingsStore(s => s.setAwayBarSeconds);
  const reopen = useAwayStore(s => s.reopen);

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>WHILE YOU WERE AWAY</Text>
      <View style={styles.card}>
        <StepSlider
          label="Pop animation"
          value={popSeconds}
          min={0}
          max={1}
          step={0.1}
          formatValue={formatAwayAnimationSeconds}
          onChange={value => setPopSeconds(roundAwayAnimationSeconds(value))}
        />
        <StepSlider
          label="Bar animation"
          value={barSeconds}
          min={0}
          max={1}
          step={0.1}
          formatValue={formatAwayAnimationSeconds}
          onChange={value => setBarSeconds(roundAwayAnimationSeconds(value))}
        />
        <Text style={styles.hint}>
          Pop: each row, rank and need % popping in, and the gap between rows. Bar: XP and need bars draining. Off shows
          it instantly.
        </Text>
        <View style={styles.buttons}>
          <Button
            variant="secondary"
            style={styles.button}
            onPress={reopen}
          >
            <View style={styles.buttonInner}>
              <Ionicons
                name="refresh-outline"
                size={16}
                color={Colors.text.secondary}
              />
              <Text
                style={styles.buttonLabel}
                numberOfLines={1}
              >
                Show again
              </Text>
            </View>
          </Button>
          <Button
            variant="secondary"
            style={styles.button}
            onPress={showAwayPreview}
          >
            <View style={styles.buttonInner}>
              <Ionicons
                name="play-outline"
                size={16}
                color={Colors.text.secondary}
              />
              <Text
                style={styles.buttonLabel}
                numberOfLines={1}
              >
                Preview
              </Text>
            </View>
          </Button>
        </View>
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
  card: { backgroundColor: Colors.bg.card, borderRadius: 8, padding: 12, gap: 10 },
  hint: { color: Colors.text.faint, fontSize: 12 },
  buttons: { flexDirection: 'row', gap: 10 },
  button: { flex: 1, padding: 12, alignItems: 'center' },
  buttonInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  buttonLabel: { color: Colors.text.secondary, fontSize: 15, fontWeight: '600' },
});
