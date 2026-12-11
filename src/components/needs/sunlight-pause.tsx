import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { resyncReminders } from '../../hooks/use-reminder-engine';
import { useCuesStore } from '../../store/cues-store';
import { useSunlightStore } from '../../store/sunlight-store';
import { Colors } from '../../utils/colors';
import { checkSunlightPlaceNow } from '../../utils/sunlight-sync';
import {
  getDefaultPauseUntil,
  getPauseUntilTime,
  SUNLIGHT_PIN_MAX_MS,
  SUNLIGHT_PIN_RADIUS_M,
} from '../../utils/sunlight-utils';
import { InfoTip } from '../info-tip';
import { Text } from '../text';
import { SunlightTimeField } from './sunlight-time-field';

const PAUSE_HERE_TIP = `Somewhere you haven't saved as a place? Drops a temporary pin here (${SUNLIGHT_PIN_RADIUS_M} m). Counting resumes and the pin is removed when you leave it.`;
const VEHICLE_TIP =
  'A pin ends as soon as you move. Pause for a set time instead. It ends by itself, or tap Paused to resume.';

/**
 * Pause outdoor detection somewhere that isn't a saved place. "Pause here" drops a temporary pin (at the
 * sunlight radius) and counting resumes once you leave it. Inside a vehicle a pin would end at once, so
 * "Pause until" pauses to a clock time instead, however far you travel.
 */
export function SunlightPauseCard() {
  const pauseUntil = useSunlightStore(state => state.pauseUntil);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [atPlace, setAtPlace] = useState<string>();
  const [until, setUntil] = useState(() => getDefaultPauseUntil(Date.now()));
  const places = useCuesStore(state => state.places);

  const pinHere = async () => {
    setBusy(true);
    setFailed(false);
    setAtPlace(undefined);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') throw new Error('no location permission');
      // Fresh check first: if this is really a saved place, no pause is needed (counting stops there by itself).
      const placeId = await checkSunlightPlaceNow();
      if (placeId) {
        setAtPlace(places.find(place => place.id === placeId)?.name ?? 'a saved place');
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const now = Date.now();
      pauseUntil(now + SUNLIGHT_PIN_MAX_MS, { lat: position.coords.latitude, lng: position.coords.longitude });
      void resyncReminders();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const pickTime = (ts: number) => {
    const picked = new Date(ts);
    setUntil(getPauseUntilTime(Date.now(), picked.getHours(), picked.getMinutes()));
  };
  // The picked clock time may have slipped into the past while the card sat open: it then means tomorrow.
  const pauseToTime = () => {
    const picked = new Date(until);
    pauseUntil(getPauseUntilTime(Date.now(), picked.getHours(), picked.getMinutes()));
  };

  return (
    <View style={styles.card}>
      <InfoTip
        text={PAUSE_HERE_TIP}
        label="About Pause here"
      >
        <Pressable
          style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
          onPress={pinHere}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel="Pause here with a temporary pin"
        >
          <Ionicons
            name="pin"
            size={12}
            color={Colors.text.primary}
          />
          <Text style={styles.chipText}>{busy ? 'Getting location…' : 'Pause here'}</Text>
        </Pressable>
      </InfoTip>
      {atPlace != null && (
        <Text style={styles.detail}>{`You're at ${atPlace}, so counting is already stopped. No pause needed.`}</Text>
      )}
      {failed && <Text style={styles.detail}>Couldn't read your location. Pause until a set time instead:</Text>}
      <View style={styles.divider} />
      <InfoTip
        text={VEHICLE_TIP}
        label="About pausing inside a vehicle"
      >
        <Text style={styles.title}>Inside a vehicle</Text>
      </InfoTip>
      <SunlightTimeField
        label="Pause until"
        value={until}
        onChange={pickTime}
        raised
        accessory={
          <Pressable
            style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
            onPress={pauseToTime}
            accessibilityRole="button"
            accessibilityLabel="Pause until the picked time"
          >
            <Ionicons
              name="pause"
              size={12}
              color={Colors.text.primary}
            />
            <Text style={styles.chipText}>Pause</Text>
          </Pressable>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
    backgroundColor: Colors.bg.input,
    borderRadius: 10,
    padding: 12,
  },
  title: {
    color: Colors.text.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  detail: {
    color: Colors.text.muted,
    fontSize: 12,
    lineHeight: 16,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.border.default,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.text.dim,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  chipText: {
    color: Colors.text.primary,
    fontSize: 13,
  },
  pressed: {
    opacity: 0.7,
  },
});
