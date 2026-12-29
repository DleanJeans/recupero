import { Ionicons } from '@expo/vector-icons';
import { type NavigationProp, useNavigation } from '@react-navigation/native';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { StepSlider } from '../../../components/step-slider';
import { Text } from '../../../components/text';
import { showAwayPreview } from '../../../hooks/use-away-report';
import { showLevelUpPreview } from '../../../hooks/use-level-up-watch';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useNeedFillPreviewStore } from '../../../store/need-fill-preview-store';
import { useSettingsStore } from '../../../store/settings-store';
import type { RootStackParamList } from '../../../types/navigation';
import { formatAwayAnimationSeconds, roundAwayAnimationSeconds } from '../../../utils/away-report-utils';
import { Colors } from '../../../utils/colors';
import { buildNeedFillPreview } from '../../../utils/need-fill-utils';
import { NEED_IDS } from '../../../utils/need-utils';

function playNeedFillPreview(navigation: NavigationProp<RootStackParamList>) {
  const behavior = useBehaviorStore.getState().behaviors.find(item => item.archivedAt == null);
  useNeedFillPreviewStore.getState().showPreview(buildNeedFillPreview(NEED_IDS, behavior));
  navigation.navigate('Home');
}

interface PreviewRowProps {
  label: string;
  hint: string;
  onPreview: () => void;
}

function PreviewRow({ label, hint, onPreview }: PreviewRowProps) {
  return (
    <View style={styles.row}>
      <View style={styles.labels}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.hint}>{hint}</Text>
      </View>
      <Button
        size="sm"
        onPress={onPreview}
        accessibilityLabel={`Preview ${label}`}
      >
        Preview
      </Button>
    </View>
  );
}

/** Speed of the "While you were away" pops and bar drains (instant to 1 s), and previews of the XP and needs animations. */
export function AnimationsSection() {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const popSeconds = useSettingsStore(s => s.awayPopSeconds);
  const setPopSeconds = useSettingsStore(s => s.setAwayPopSeconds);
  const barSeconds = useSettingsStore(s => s.awayBarSeconds);
  const setBarSeconds = useSettingsStore(s => s.setAwayBarSeconds);

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>ANIMATIONS</Text>
      <View style={styles.card}>
        <Text style={styles.label}>While you were away</Text>
        <StepSlider
          label="Pop"
          value={popSeconds}
          min={0}
          max={1}
          step={0.1}
          formatValue={formatAwayAnimationSeconds}
          onChange={value => setPopSeconds(roundAwayAnimationSeconds(value))}
        />
        <StepSlider
          label="Bar"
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
      <View style={styles.card}>
        <PreviewRow
          label="Needs filled"
          hint="Card on Routines after a log or sync"
          onPreview={() => playNeedFillPreview(navigation)}
        />
        <View style={styles.divider} />
        <PreviewRow
          label="Rank up"
          hint="Confetti when a behavior ranks up"
          onPreview={showLevelUpPreview}
        />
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
  card: { backgroundColor: Colors.bg.card, borderRadius: 8, padding: 12, gap: 10, marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: Colors.border.default },
  labels: { flex: 1, minWidth: 0, gap: 2 },
  label: { color: Colors.text.secondary, fontSize: 15 },
  hint: { color: Colors.text.faint, fontSize: 12 },
  button: { padding: 12, alignItems: 'center' },
  buttonInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  buttonLabel: { color: Colors.text.secondary, fontSize: 15, fontWeight: '600' },
});
