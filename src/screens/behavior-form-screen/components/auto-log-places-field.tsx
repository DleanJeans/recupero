import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { CheckboxRow } from '../../../components/checkbox-row';
import { CueSegmentedControl } from '../../../components/cues/cue-segmented-control';
import { Text } from '../../../components/text';
import { useCuesStore } from '../../../store/cues-store';
import type { AutoLogPlaces } from '../../../types/behavior';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { getPlaceEmoji, sortPlacesHomeFirst } from '../../../utils/cue-utils';
import { GAP_OPTIONS, MIN_STAY_OPTIONS } from '../../../utils/place-visit-utils';

const STAY_CHOICES = MIN_STAY_OPTIONS.map(min => ({ value: String(min), label: `${min} min` }));
const GAP_CHOICES = GAP_OPTIONS.map(min => ({ value: String(min), label: min === 0 ? 'Off' : `${min} min` }));

interface Props {
  enabled: boolean;
  value: AutoLogPlaces;
  onToggle: () => void;
  onChange: (value: AutoLogPlaces) => void;
}

/** Behavior form: log time spent at any of the picked saved places, from arriving to leaving. */
export function AutoLogPlacesField({ enabled, value, onToggle, onChange }: Props) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const places = useCuesStore(s => s.places);
  const { placeIds, minStayMin, gapMin, ask } = value;

  return (
    <CheckboxRow
      label="Auto-log at places"
      hint="Log time spent at a saved place"
      checked={enabled}
      onToggle={onToggle}
    >
      {enabled && (
        <View style={styles.content}>
          {sortPlacesHomeFirst(places).map(place => {
            const checked = placeIds.includes(place.id);
            return (
              <Pressable
                key={place.id}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                onPress={() =>
                  onChange({
                    ...value,
                    placeIds: checked ? placeIds.filter(id => id !== place.id) : [...placeIds, place.id],
                  })
                }
                accessibilityRole="checkbox"
                accessibilityLabel={place.name}
                accessibilityState={{ checked }}
              >
                <AppIcon
                  value={getPlaceEmoji(place)}
                  size={20}
                />
                <Text
                  style={styles.name}
                  numberOfLines={1}
                >
                  {place.name}
                </Text>
                <Ionicons
                  name={checked ? 'checkbox' : 'square-outline'}
                  size={22}
                  color={checked ? Colors.text.primary : Colors.border.light}
                />
              </Pressable>
            );
          })}
          <Pressable
            style={({ pressed }) => [styles.add, pressed && styles.pressed]}
            onPress={() => navigation.navigate('LocationEdit')}
            accessibilityRole="button"
          >
            <Ionicons
              name="add"
              size={16}
              color={Colors.text.secondary}
            />
            <Text style={styles.addText}>Add a place</Text>
          </Pressable>
          <Text style={styles.label}>Log if I stay at least</Text>
          <CueSegmentedControl
            value={String(minStayMin)}
            options={STAY_CHOICES}
            onChange={next => onChange({ ...value, minStayMin: Number(next) })}
            fit
          />
          <Text style={styles.label}>Ignore short trips out</Text>
          <CueSegmentedControl
            value={String(gapMin)}
            options={GAP_CHOICES}
            onChange={next => onChange({ ...value, gapMin: Number(next) })}
            fit
          />
          <CheckboxRow
            variant="row"
            label="Ask before logging"
            hint="Check with me when I leave"
            checked={ask === true}
            onToggle={() => onChange({ ...value, ask: ask ? undefined : true })}
          />
          {Platform.OS === 'web' && <Text style={styles.note}>Your phone does the logging, not this computer.</Text>}
        </View>
      )}
    </CheckboxRow>
  );
}

const styles = StyleSheet.create({
  content: { gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: Colors.bg.card,
  },
  name: { flex: 1, color: Colors.text.primary, fontSize: 15, fontWeight: '600' },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.border.light,
  },
  addText: { color: Colors.text.secondary, fontSize: 14, fontWeight: '600' },
  label: { color: Colors.text.light, fontSize: 13, fontWeight: '600', marginTop: 4 },
  note: { color: Colors.text.muted, fontSize: 12 },
  pressed: { opacity: 0.7 },
});
