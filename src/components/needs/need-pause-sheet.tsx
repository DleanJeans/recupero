import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCuesStore } from '../../store/cues-store';
import { useHealthBarsStore } from '../../store/health-bars-store';
import { useNeedsStore } from '../../store/needs-store';
import type { NeedId } from '../../types/need';
import { Colors } from '../../utils/colors';
import { getDefaultNeedPauseUntil, isNeedPauseOver, isVagueFix } from '../../utils/need-pause-utils';
import { NEED_INFO } from '../../utils/need-utils';
import { requestBackgroundLocationPermission } from '../../utils/reminder-geofencing';
import { AppModal } from '../app-modal';
import { Button } from '../button';
import { DateTimeButton } from '../date-time-button';
import { Text } from '../text';

type Choice = 'here' | 'home' | 'time' | 'manual';

interface NeedPauseSheetProps {
  needId: NeedId;
  level?: number;
  onClose: () => void;
}

/** Pauses a need that doesn't apply right now, and picks when it resumes: by leaving, at home, at a time or by hand. */
export function NeedPauseSheet({ needId, level, onClose }: NeedPauseSheetProps) {
  const insets = useSafeAreaInsets();
  const pauseNeed = useNeedsStore(state => state.pauseNeed);
  const home = useCuesStore(state => state.places.find(place => place.isHome));
  const healthBarsOn = useHealthBarsStore(state => state.enabled);
  // Only the phone knows where you are.
  const canLocate = Platform.OS !== 'web';
  const [choice, setChoice] = useState<Choice>(canLocate ? 'here' : 'time');
  const [until, setUntil] = useState(() => getDefaultNeedPauseUntil(Date.now()));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const { label } = NEED_INFO[needId];

  /** Where the phone is, after making sure it may notice you moving with the app closed. */
  const locate = async () => {
    const allowed = await requestBackgroundLocationPermission();
    const { status } = await Location.getForegroundPermissionsAsync();
    if (status !== 'granted') throw new Error('no location permission');
    const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    return { allowed, point: { lat: coords.latitude, lng: coords.longitude }, accuracy: coords.accuracy };
  };

  const pause = async () => {
    setProblem(undefined);
    if (choice === 'manual') {
      pauseNeed(needId, {});
      onClose();
      return;
    }
    if (choice === 'time') {
      if (until <= Date.now()) {
        setProblem('Pick a time that is still to come.');
        return;
      }
      pauseNeed(needId, { until });
      onClose();
      return;
    }
    setBusy(true);
    try {
      const { point, accuracy } = await locate();
      if (choice === 'home' && isNeedPauseOver({ start: 0, home: true }, point, accuracy, home)) {
        setProblem("You're at home already. Pick another way to end the pause.");
        return;
      }
      // A pin dropped from a vague reading can land far off, and the next good one would count as leaving.
      if (choice === 'here' && isVagueFix(accuracy)) {
        setProblem('Your location is too vague here. Try again in a moment, or pick another way.');
        return;
      }
      pauseNeed(needId, choice === 'here' ? { pin: point } : { home: true });
      onClose();
    } catch {
      setProblem("Couldn't read your location. Pause until a time instead, or until you resume.");
    } finally {
      setBusy(false);
    }
  };

  const options: Array<{ id: Choice; emoji: string; title: string; hint: string }> = [
    ...(canLocate
      ? [
          { id: 'here' as const, emoji: '📍', title: 'Until I leave here', hint: 'Drops a pin where you are now' },
          ...(home
            ? [
                {
                  id: 'home' as const,
                  emoji: '🏠',
                  title: "Until I'm home",
                  hint: `Resumes when you reach ${home.name}`,
                },
              ]
            : []),
        ]
      : []),
    { id: 'time', emoji: '🕗', title: 'Until a time', hint: 'Resumes by itself' },
    { id: 'manual', emoji: '⏸️', title: 'Until I resume', hint: 'Stays paused until you tap Resume' },
  ];
  const stays = level == null ? `${label} stands still` : `${label} stays at ${Math.round(level)}%`;

  return (
    <AppModal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityLabel="Close"
      />
      <View style={styles.sheet}>
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 18 + insets.bottom }]}>
          <Text style={styles.title}>Pause {label}</Text>
          <Text style={styles.note}>
            {`While paused, ${stays}${healthBarsOn ? ", sends no nudges and doesn't hurt your health bars." : ' and sends no nudges.'}`}
          </Text>
          {options.map(option => {
            const selected = option.id === choice;
            return (
              <Pressable
                key={option.id}
                style={({ pressed }) => [styles.option, selected && styles.selected, pressed && styles.pressed]}
                onPress={() => {
                  setChoice(option.id);
                  setProblem(undefined);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
              >
                <Text style={styles.emoji}>{option.emoji}</Text>
                <View style={styles.optionText}>
                  <Text style={styles.optionTitle}>{option.title}</Text>
                  <Text style={styles.hint}>{option.hint}</Text>
                  {option.id === 'time' && selected ? (
                    <View style={styles.time}>
                      <DateTimeButton
                        value={until}
                        onChange={setUntil}
                        accessibilityLabel="When the pause ends"
                      />
                    </View>
                  ) : null}
                </View>
                {selected ? (
                  <Ionicons
                    name="checkmark-circle"
                    size={20}
                    color={Colors.type.desirable}
                  />
                ) : null}
              </Pressable>
            );
          })}
          {problem ? <Text style={styles.problem}>{problem}</Text> : null}
          <Button
            variant="primary"
            onPress={() => void pause()}
            disabled={busy}
          >
            {busy ? 'Getting location…' : 'Pause'}
          </Button>
        </ScrollView>
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    backgroundColor: Colors.bg.darker,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
  },
  content: { padding: 18, gap: 10 },
  title: { color: Colors.text.primary, fontSize: 18, fontWeight: '700' },
  note: { color: Colors.text.muted, fontSize: 13, lineHeight: 18 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    backgroundColor: Colors.bg.card,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  selected: { borderColor: Colors.type.desirable },
  pressed: { opacity: 0.7 },
  emoji: { fontSize: 18, width: 24, textAlign: 'center' },
  optionText: { flex: 1, gap: 2 },
  optionTitle: { color: Colors.text.primary, fontSize: 15, fontWeight: '600' },
  hint: { color: Colors.text.muted, fontSize: 12 },
  time: { alignItems: 'flex-start', marginTop: 6 },
  problem: { color: Colors.type.neutral, fontSize: 13, lineHeight: 18 },
});
