import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useCuesStore } from '../../store/cues-store';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { getPlaceEmoji, sortPlacesHomeFirst } from '../../utils/cue-utils';
import { AppIcon } from '../app-icon';
import { Text } from '../text';
import { SUNLIGHT_COLOR } from './sunlight-bar-row';

/** Saved places inside the Sunlight settings: tap one to edit or delete it, or add a new one. */
export function SunlightSavedPlaces() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const places = useCuesStore(state => state.places);

  return (
    <View style={styles.list}>
      {sortPlacesHomeFirst(places).map(place => (
        <Pressable
          key={place.id}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          onPress={() => navigation.navigate('LocationEdit', { placeId: place.id })}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${place.name}`}
        >
          <AppIcon
            value={getPlaceEmoji(place)}
            size={18}
          />
          <Text
            style={styles.name}
            numberOfLines={1}
          >
            {place.name}
          </Text>
          <Text
            style={styles.radius}
            numberOfLines={1}
          >{`${place.radiusM} m`}</Text>
          <Ionicons
            name="chevron-forward"
            size={14}
            color={Colors.text.faint}
          />
        </Pressable>
      ))}
      <Pressable
        style={({ pressed }) => [styles.row, styles.addRow, pressed && styles.pressed]}
        onPress={() => navigation.navigate('LocationEdit')}
        accessibilityRole="button"
      >
        <Ionicons
          name="add"
          size={18}
          color={SUNLIGHT_COLOR}
        />
        <Text style={styles.addText}>Add place</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: Colors.bg.card,
  },
  name: {
    flex: 1,
    color: Colors.text.primary,
    fontSize: 13,
  },
  radius: {
    flexShrink: 0,
    color: Colors.text.muted,
    fontSize: 12,
  },
  addRow: {
    justifyContent: 'center',
    gap: 6,
  },
  addText: {
    color: SUNLIGHT_COLOR,
    fontSize: 13,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.7,
  },
});
